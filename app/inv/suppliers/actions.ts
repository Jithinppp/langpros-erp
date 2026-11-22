"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { logServerError, friendlyDbError } from "@/lib/errors";
import { firstSupplierIssue } from "@/lib/suppliers";

function fail(message: string): never {
  redirect(`/inv/suppliers?error=${encodeURIComponent(message)}`);
}

function text(formData: FormData, key: string, max: number): string | null {
  const value = formData.get(key)?.toString().trim() ?? "";
  return value ? value.slice(0, max) : null;
}

export async function createSupplier(formData: FormData) {
  const supabase = await createServerClient();

  const issue = firstSupplierIssue(formData);
  if (issue) fail(issue.error);

  const { error } = await supabase.from("suppliers").insert({
    name: text(formData, "name", 120),
    contact: text(formData, "contact", 120),
    phone: text(formData, "phone", 60),
    email: text(formData, "email", 160),
    notes: text(formData, "notes", 500),
  });
  if (error) {
    logServerError("suppliers.create", error);
    fail(friendlyDbError(error) ?? "Could not save the supplier.");
  }

  revalidatePath("/inv/suppliers");
  redirect("/inv/suppliers");
}

export async function updateSupplier(formData: FormData) {
  const supabase = await createServerClient();

  const id = formData.get("id")?.toString().trim();
  if (!id) fail("Missing supplier id.");

  const issue = firstSupplierIssue(formData);
  if (issue) fail(issue.error);

  const { error } = await supabase
    .from("suppliers")
    .update({
      name: text(formData, "name", 120),
      contact: text(formData, "contact", 120),
      phone: text(formData, "phone", 60),
      email: text(formData, "email", 160),
      notes: text(formData, "notes", 500),
    })
    .eq("id", id);
  if (error) {
    logServerError("suppliers.update", error);
    fail(friendlyDbError(error) ?? "Could not save the changes.");
  }

  revalidatePath("/inv/suppliers");
  redirect("/inv/suppliers");
}

export async function removeSupplier(formData: FormData) {
  const supabase = await createServerClient();

  const id = formData.get("id")?.toString().trim();
  if (!id) fail("Missing supplier id.");

  const { error } = await supabase.from("suppliers").delete().eq("id", id);
  if (error) {
    logServerError("suppliers.remove", error);
    fail(
      error.code === "23503"
        ? "Assets still name this supplier — they keep the reference."
        : friendlyDbError(error) ?? "Could not remove the supplier.",
    );
  }

  revalidatePath("/inv/suppliers");
  redirect("/inv/suppliers");
}
