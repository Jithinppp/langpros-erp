"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { logServerError, friendlyDbError } from "@/lib/errors";
import { areaPath } from "@/lib/area.server";
import { text } from "@/lib/validate";
import {
  firstSupplierIssue,
  parseSupplierContacts,
} from "@/lib/suppliers";

// Inline form state, shared with the clients' pattern: the error renders
// next to the field it names.
export type SupplierFormState = { error?: string; field?: string } | undefined;

export async function createSupplier(
  _prev: SupplierFormState,
  formData: FormData,
): Promise<SupplierFormState> {
  const supabase = await createServerClient();

  const issue = firstSupplierIssue(formData);
  if (issue) return { field: issue.field, error: issue.error };
  const contacts = parseSupplierContacts(formData.get("contacts"));
  if (!contacts.ok) return { error: contacts.error };

  const { error } = await supabase.from("suppliers").insert({
    name: text(formData, "name", 120),
    contacts: contacts.contacts,
    website: text(formData, "website", 240),
    email: text(formData, "email", 160),
    notes: text(formData, "notes", 500),
  });
  if (error) {
    logServerError("suppliers.create", error);
    return {
      error: friendlyDbError(error) ?? "Could not save the supplier.",
    };
  }

  revalidatePath("/inv/suppliers");
  return {};
}

export async function updateSupplier(
  _prev: SupplierFormState,
  formData: FormData,
): Promise<SupplierFormState> {
  const supabase = await createServerClient();

  const id = text(formData, "id", 36);
  if (!id) return { error: "Missing supplier id." };

  const issue = firstSupplierIssue(formData);
  if (issue) return { field: issue.field, error: issue.error };
  const contacts = parseSupplierContacts(formData.get("contacts"));
  if (!contacts.ok) return { error: contacts.error };

  const { error } = await supabase
    .from("suppliers")
    .update({
      name: text(formData, "name", 120),
      contacts: contacts.contacts,
      website: text(formData, "website", 240),
      email: text(formData, "email", 160),
      notes: text(formData, "notes", 500),
    })
    .eq("id", id)
    .is("deleted_at", null);
  if (error) {
    logServerError("suppliers.update", error);
    return {
      error: friendlyDbError(error) ?? "Could not save the changes.",
    };
  }

  revalidatePath("/inv/suppliers");
  return {};
}

export async function archiveSupplier(formData: FormData) {
  const supabase = await createServerClient();

  const id = formData.get("id")?.toString().trim();
  // Either area's page may host the archive; same-app paths only.
  const back =
    formData.get("return_to")?.toString() === "/pm/suppliers"
      ? "/pm/suppliers"
      : "/inv/suppliers";
  async function fail(message: string): Promise<never> {
    redirect(await areaPath(`${back}?error=${encodeURIComponent(message)}`));
  }

  if (!id) return fail("Missing supplier id.");

  const { data: existing } = await supabase
    .from("suppliers")
    .select("name")
    .eq("id", id)
    .single();
  const supplierName = existing?.name ?? "supplier";

  const { error } = await supabase
    .from("suppliers")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .is("deleted_at", null);
  if (error) {
    logServerError("suppliers.archive", error);
    return fail(friendlyDbError(error) ?? "Could not archive the supplier.");
  }

  revalidatePath("/inv/suppliers");
  revalidatePath("/pm/suppliers");
  revalidatePath("/inv/suppliers/archived");
  redirect(await areaPath(`${back}?ok=${encodeURIComponent(`Supplier archived · ${supplierName}`)}`));
}

// Bulk archive from the tick-selection toolbar; same all-or-nothing as models.
export async function archiveSuppliers(
  formData: FormData,
): Promise<{ error?: string; receipt?: string }> {
  const supabase = await createServerClient();

  const ids = (formData.get("ids")?.toString() ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (ids.length === 0) return { error: "Select at least one supplier." };

  const { data, error } = await supabase
    .from("suppliers")
    .update({ deleted_at: new Date().toISOString() })
    .in("id", ids)
    .is("deleted_at", null)
    .select("id");
  if (error) {
    logServerError("suppliers.archiveMany", error);
    return {
      error: friendlyDbError(error) ?? "Could not archive the selected suppliers.",
    };
  }

  revalidatePath("/inv/suppliers");
  revalidatePath("/pm/suppliers");
  revalidatePath("/inv/suppliers/archived");
  const count = data?.length ?? ids.length;
  return {
    receipt: `${count} supplier${count === 1 ? "" : "s"}`,
  };
}

// Permanent delete from the Archived page: only already-archived suppliers go.
export async function hardDeleteSuppliers(
  formData: FormData,
): Promise<{ error?: string; receipt?: string }> {
  const supabase = await createServerClient();
  const ids = (formData.get("ids")?.toString() ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (ids.length === 0) return { error: "Select at least one supplier." };

  const { error } = await supabase.rpc("hard_delete_suppliers", {
    p_ids: ids,
  });
  if (error) {
    logServerError("suppliers.hardDelete", error);
    return { error: error.message || "Could not delete the supplier." };
  }

  revalidatePath("/inv/suppliers/archived");
  revalidatePath("/inv/suppliers");
  revalidatePath("/pm/suppliers");
  return {
    receipt: `${ids.length} supplier${ids.length === 1 ? "" : "s"}`,
  };
}
