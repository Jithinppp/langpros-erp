"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { ValidationError, number, requiredText, text } from "@/lib/validate";
import { logServerError } from "@/lib/errors";
import { areaPath } from "@/lib/area.server";
import { isInvLike, isPmLike } from "@/lib/roles";

export type SubrentFormState = { error?: string } | undefined;

export async function createSubrentItem(
  _prev: SubrentFormState,
  formData: FormData,
): Promise<SubrentFormState> {
  const profile = await getProfile();
  if (!isInvLike(profile?.role) && !isPmLike(profile?.role)) {
    redirect("/no-access");
  }

  const supabase = await createServerClient();

  try {
    const modelId = requiredText(formData, "model_id", "Model", 36);
    const quantity = number(formData, "quantity", "Quantity", {
      min: 1,
      max: 100000,
      integer: true,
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
      return { error: "Could not save the sub-rented item." };
    }
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }

  revalidatePath("/inv/subrent");
  revalidatePath("/pm/subrent");
  return {};
}

export async function updateSubrentItem(
  _prev: SubrentFormState,
  formData: FormData,
): Promise<SubrentFormState> {
  const profile = await getProfile();
  if (!isInvLike(profile?.role) && !isPmLike(profile?.role)) {
    redirect("/no-access");
  }

  const id = text(formData, "id", 36);
  if (!id) return { error: "Missing sub-rented item id." };

  const supabase = await createServerClient();

  try {
    const quantity = number(formData, "quantity", "Quantity", {
      min: 1,
      max: 100000,
      integer: true,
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
      .eq("id", id)
      .is("deleted_at", null);
    if (error) {
      logServerError("subrent.update", error);
      return { error: "Could not save the changes." };
    }
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }

  revalidatePath("/inv/subrent");
  revalidatePath("/pm/subrent");
  return {};
}

export async function archiveSubrentItem(formData: FormData) {
  const profile = await getProfile();
  if (!isInvLike(profile?.role)) {
    redirect("/no-access");
  }

  const id = text(formData, "id", 36);
  if (!id) return;

  const supabase = await createServerClient();

  const { error } = await supabase
    .from("subrent_inventory")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .is("deleted_at", null);
  if (error) {
    logServerError("subrent.archive", error);
    redirect(
      await areaPath(
        `/inv/subrent?error=${encodeURIComponent(
          "Could not archive the sub-rented item.",
        )}`,
      ),
    );
  }

  revalidatePath("/inv/subrent/archived");
  redirect(await areaPath(`/inv/subrent?ok=${encodeURIComponent("Sub-rented item archived")}`));
}

// Bulk archive from the tick-selection toolbar; same all-or-nothing as suppliers.
export async function archiveSubrentItems(
  formData: FormData,
): Promise<{ error?: string; receipt?: string }> {
  const profile = await getProfile();
  if (!isInvLike(profile?.role)) {
    return { error: "Only the inventory manager can archive sub-rented items." };
  }

  const supabase = await createServerClient();
  const ids = (formData.get("ids")?.toString() ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (ids.length === 0) return { error: "Select at least one item." };

  const { data, error } = await supabase
    .from("subrent_inventory")
    .update({ deleted_at: new Date().toISOString() })
    .in("id", ids)
    .is("deleted_at", null)
    .select("id");
  if (error) {
    logServerError("subrent.archiveMany", error);
    return { error: "Could not archive the selected sub-rented items." };
  }

  revalidatePath("/inv/subrent");
  revalidatePath("/pm/subrent");
  revalidatePath("/inv/subrent/archived");
  const count = data?.length ?? ids.length;
  return {
    receipt: `${count} ${count === 1 ? "item" : "items"}`,
  };
}

// Permanent delete from the Archived page: only already-archived items go.
export async function hardDeleteSubrent(
  formData: FormData,
): Promise<{ error?: string; receipt?: string }> {
  const profile = await getProfile();
  if (!isInvLike(profile?.role)) {
    return { error: "Only the inventory manager can delete sub-rented items." };
  }

  const supabase = await createServerClient();
  const ids = (formData.get("ids")?.toString() ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (ids.length === 0) return { error: "Select at least one item." };

  const { error } = await supabase.rpc("hard_delete_subrent", { p_ids: ids });
  if (error) {
    logServerError("subrent.hardDelete", error);
    return { error: error.message || "Could not delete the sub-rented item." };
  }

  revalidatePath("/inv/subrent/archived");
  revalidatePath("/inv/subrent");
  return {
    receipt: `${ids.length} ${ids.length === 1 ? "item" : "items"}`,
  };
}
