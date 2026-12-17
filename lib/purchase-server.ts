import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";
import { date, number, text, ValidationError } from "./validate";
import { purchaseChoice } from "./purchases";
import { logServerError } from "./errors";

type Client = SupabaseClient<Database>;

// Reads the purchase block shared by the asset and unit forms: either an
// existing invoice (picked from the list) or a new one, with a supplier
// picked from Suppliers or typed as a new name.
export async function savePurchase(
  supabase: Client,
  formData: FormData,
): Promise<{ id: string | null } | { error: string }> {
  try {
    const existingPurchase = text(formData, "purchase_id", 36);
    let supplierId = text(formData, "purchase_supplier_id", 36);
    const supplierName = text(formData, "purchase_supplier_new", 120);
    if (!existingPurchase && supplierName) {
      const { data: match } = await supabase
        .from("suppliers")
        .select("id")
        .eq("name", supplierName)
        .is("deleted_at", null)
        .limit(1);
      if (match && match.length > 0) {
        supplierId = match[0].id as string;
      } else {
        const { data: created, error: supplierError } = await supabase
          .from("suppliers")
          .insert({ name: supplierName })
          .select("id")
          .single();
        if (supplierError || !created) {
          logServerError("purchases.createSupplier", supplierError);
          return { error: "Could not save the supplier." };
        }
        supplierId = created.id as string;
      }
    }

    const choice = purchaseChoice({
      existing: existingPurchase,
      supplier_id: supplierId,
      invoice_no: text(formData, "purchase_invoice", 60),
      purchase_date: date(formData, "purchase_date", "Purchase date"),
      total_cost: number(formData, "purchase_total", "Total cost", { min: 0 }),
    });
    if (choice.kind === "existing") return { id: choice.id };
    if (choice.kind === "none") return { id: null };

    const { data, error } = await supabase
      .from("purchases")
      .insert({
        supplier_id: choice.supplier_id,
        invoice_no: choice.invoice_no,
        purchase_date: choice.purchase_date,
        total_cost: choice.total_cost,
      })
      .select("id")
      .single();
    if (error || !data) {
      logServerError("purchases.create", error);
      return { error: "Could not save the purchase." };
    }
    return { id: data.id as string };
  } catch (error) {
    if (error instanceof ValidationError) return { error: error.message };
    throw error;
  }
}
