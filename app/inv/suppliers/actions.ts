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
    .eq("id", id);
  if (error) {
    logServerError("suppliers.update", error);
    return {
      error: friendlyDbError(error) ?? "Could not save the changes.",
    };
  }

  revalidatePath("/inv/suppliers");
  return {};
}

export async function removeSupplier(formData: FormData) {
  const supabase = await createServerClient();

  const id = formData.get("id")?.toString().trim();
  // Either area's page may host the remove; same-app paths only.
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

  const { error } = await supabase.from("suppliers").delete().eq("id", id);
  if (error) {
    logServerError("suppliers.remove", error);
    return fail(
      error.code === "23503"
        ? "Assets still name this supplier — they keep the reference."
        : friendlyDbError(error) ?? "Could not remove the supplier.",
    );
  }

  revalidatePath("/inv/suppliers");
  revalidatePath("/pm/suppliers");
  redirect(await areaPath(`${back}?ok=${encodeURIComponent(`Supplier removed · ${supplierName}`)}`));
}

// Bulk delete from the tick-selection toolbar; same all-or-nothing as models.
export async function removeSuppliers(
  formData: FormData,
): Promise<{ error?: string; receipt?: string }> {
  const supabase = await createServerClient();

  const ids = (formData.get("ids")?.toString() ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (ids.length === 0) return { error: "Select at least one supplier." };

  const { error } = await supabase.from("suppliers").delete().in("id", ids);
  if (error) {
    logServerError("suppliers.removeMany", error);
    return {
      error: friendlyDbError(error) ?? "Could not remove the selected suppliers.",
    };
  }

  revalidatePath("/inv/suppliers");
  revalidatePath("/pm/suppliers");
  return {
    receipt: `${ids.length} supplier${ids.length === 1 ? "" : "s"}`,
  };
}
