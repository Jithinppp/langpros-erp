"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { ValidationError, number, requiredText, text } from "@/lib/validate";
import { logServerError } from "@/lib/errors";

function fail(message: string): never {
  redirect(`/inv/subrent?error=${encodeURIComponent(message)}`);
}

export async function createSubrentItem(formData: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "INV" && profile?.role !== "PM") {
    redirect("/no-access");
  }

  const supabase = await createServerClient();

  try {
    const modelId = requiredText(formData, "model_id", "Model", 36);
    const quantity = number(formData, "quantity", "Quantity", {
      min: 1,
      max: 100000,
    });
    if (quantity === null) throw new ValidationError("Quantity is required.");
    const rentalRate = number(formData, "rental_rate", "Rental rate", {
      min: 0,
      max: 1000000,
    });
    const supplierId = text(formData, "supplier_id", 36);
    const industryDetails = text(formData, "industry_details", 1000);
    const status = text(formData, "status", 20) ?? "active";
    if (!["active", "depleted", "returned"].includes(status)) {
      throw new ValidationError("Invalid status.");
    }

    const { error } = await supabase.from("subrent_inventory").insert({
      model_id: modelId,
      quantity,
      rental_rate: rentalRate ?? null,
      supplier_id: supplierId ?? null,
      industry_details: industryDetails ?? null,
      status,
    });
    if (error) {
      logServerError("subrent.create", error);
      fail("Could not save the sub-rented item.");
    }
  } catch (e) {
    if (e instanceof ValidationError) fail(e.message);
    throw e;
  }

  revalidatePath("/inv/subrent");
  redirect(`/inv/subrent?ok=${encodeURIComponent("Sub-rented item added")}`);
}

export async function updateSubrentItem(formData: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "INV" && profile?.role !== "PM") {
    redirect("/no-access");
  }

  const id = text(formData, "id", 36);
  if (!id) fail("Missing sub-rented item id.");

  const supabase = await createServerClient();

  try {
    const quantity = number(formData, "quantity", "Quantity", {
      min: 1,
      max: 100000,
    });
    if (quantity === null) throw new ValidationError("Quantity is required.");
    const rentalRate = number(formData, "rental_rate", "Rental rate", {
      min: 0,
      max: 1000000,
    });
    const supplierId = text(formData, "supplier_id", 36);
    const industryDetails = text(formData, "industry_details", 1000);
    const status = text(formData, "status", 20) ?? "active";
    if (!["active", "depleted", "returned"].includes(status)) {
      throw new ValidationError("Invalid status.");
    }

    const { error } = await supabase
      .from("subrent_inventory")
      .update({
        quantity,
        rental_rate: rentalRate ?? null,
        supplier_id: supplierId ?? null,
        industry_details: industryDetails ?? null,
        status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (error) {
      logServerError("subrent.update", error);
      fail("Could not save the changes.");
    }
  } catch (e) {
    if (e instanceof ValidationError) fail(e.message);
    throw e;
  }

  revalidatePath("/inv/subrent");
  redirect(`/inv/subrent?ok=${encodeURIComponent("Sub-rented item saved")}`);
}

export async function deleteSubrentItem(formData: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "INV") {
    redirect("/no-access");
  }

  const id = text(formData, "id", 36);
  if (!id) return;

  const supabase = await createServerClient();

  const { error } = await supabase
    .from("subrent_inventory")
    .delete()
    .eq("id", id);
  if (error) {
    logServerError("subrent.delete", error);
    redirect(
      `/inv/subrent?error=${encodeURIComponent(
        "Could not delete the sub-rented item.",
      )}`,
    );
  }

  redirect(`/inv/subrent?ok=${encodeURIComponent("Sub-rented item removed")}`);
}
