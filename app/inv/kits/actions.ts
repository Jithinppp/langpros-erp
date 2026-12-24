"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { isInvLike } from "@/lib/roles";
import { text } from "@/lib/validate";
import { logServerError, friendlyDbError } from "@/lib/errors";
import { areaPath } from "@/lib/area.server";

export type KitFormState = { error?: string; field?: string } | undefined;

async function fail(message: string, path = "/inv/kits"): Promise<never> {
  redirect(await areaPath(`${path}?error=${encodeURIComponent(message)}`));
}

export async function createKit(
  _prev: KitFormState,
  formData: FormData,
): Promise<KitFormState> {
  const profile = await getProfile();
  if (!profile || !isInvLike(profile.role)) redirect("/no-access");

  const supabase = await createServerClient();
  const categoryId = text(formData, "category_id", 36);
  const name = text(formData, "name", 120);
  if (!categoryId) return { field: "category_id", error: "Pick a category." };
  if (!name) return { field: "name", error: "Give the kit a name." };

  const { data, error } = await supabase
    .from("kits")
    .insert({ category_id: categoryId, name })
    .select("id")
    .single();
  if (error || !data) {
    logServerError("kits.create", error);
    return { error: friendlyDbError(error) ?? "Could not create the kit." };
  }

  revalidatePath("/inv/kits");
  redirect(await areaPath(`/inv/kits/${data.id}`));
}

export async function addKitItems(formData: FormData) {
  const profile = await getProfile();
  if (!profile || !isInvLike(profile.role)) redirect("/no-access");

  const supabase = await createServerClient();
  const kitId = text(formData, "kit_id");
  const assetIds = [
    ...new Set(
      formData
        .getAll("asset_id")
        .filter(
          (value): value is string => typeof value === "string" && value !== "",
        ),
    ),
  ];
  if (!kitId) return fail("Missing kit.");
  if (assetIds.length === 0) {
    return fail("Select at least one asset.", `/inv/kits/${kitId}`);
  }

  const { data: assets, error: assetsError } = await supabase
    .from("assets")
    .select("id, kind, status, deleted_at")
    .in("id", assetIds);
  if (assetsError) {
    logServerError("kits.addItems.check", assetsError);
    return fail("Could not add those assets to the kit.", `/inv/kits/${kitId}`);
  }
  if (
    (assets ?? []).length !== assetIds.length ||
    (assets ?? []).some(
      (asset) =>
        asset.deleted_at ||
        asset.kind !== "serialized" ||
        asset.status !== "available",
    )
  ) {
    return fail(
      "Only available serialized assets can go into a kit.",
      `/inv/kits/${kitId}`,
    );
  }

  const { error } = await supabase.from("kit_items").insert(
    assetIds.map((assetId) => ({ kit_id: kitId, asset_id: assetId })),
  );
  if (error) {
    logServerError("kits.addItems", error);
    return fail(
      error.code === "23505"
        ? "One of those assets is already in another kit."
        : "Could not add those assets to the kit.",
      `/inv/kits/${kitId}`,
    );
  }

  revalidatePath(`/inv/kits/${kitId}`);
  revalidatePath("/inv/kits");
  redirect(
    await areaPath(
      `/inv/kits/${kitId}?ok=${encodeURIComponent(
        `Added ${assetIds.length} ${assetIds.length === 1 ? "asset" : "assets"}`,
      )}`,
    ),
  );
}

export async function removeKitItem(formData: FormData) {
  const profile = await getProfile();
  if (!profile || !isInvLike(profile.role)) redirect("/no-access");

  const supabase = await createServerClient();
  const kitId = text(formData, "kit_id");
  const assetId = text(formData, "asset_id");
  if (!kitId || !assetId) return;

  const { error } = await supabase
    .from("kit_items")
    .delete()
    .eq("kit_id", kitId)
    .eq("asset_id", assetId);
  if (error) {
    logServerError("kits.removeItem", error);
    return fail("Could not remove that asset from the kit.", `/inv/kits/${kitId}`);
  }

  revalidatePath(`/inv/kits/${kitId}`);
  revalidatePath("/inv/kits");
  redirect(
    await areaPath(
      `/inv/kits/${kitId}?ok=${encodeURIComponent("Asset removed from the kit")}`,
    ),
  );
}

export async function deleteKit(formData: FormData) {
  const profile = await getProfile();
  if (!profile || !isInvLike(profile.role)) redirect("/no-access");

  const supabase = await createServerClient();
  const kitId = text(formData, "kit_id");
  if (!kitId) return;

  const { error } = await supabase.from("kits").delete().eq("id", kitId);
  if (error) {
    logServerError("kits.delete", error);
    return fail("Could not delete the kit.", `/inv/kits/${kitId}`);
  }

  revalidatePath("/inv/kits");
  redirect(
    await areaPath(`/inv/kits?ok=${encodeURIComponent("Kit removed")}`),
  );
}
