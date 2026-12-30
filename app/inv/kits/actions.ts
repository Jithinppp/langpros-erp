"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { getProfile } from "@/lib/auth";
import { isInvLike } from "@/lib/roles";
import { text } from "@/lib/validate";
import { logServerError, friendlyDbError } from "@/lib/errors";
import { areaPath } from "@/lib/area.server";

export type KitFormState =
  | { error?: string; field?: string; receipt?: string }
  | undefined;

function revalidateKitPaths(kitId?: string) {
  if (kitId) {
    revalidatePath(`/inv/kits/${kitId}`);
    revalidatePath(`/pm-inv/kits/${kitId}`);
  }
  revalidatePath("/inv/kits");
  revalidatePath("/pm-inv/kits");
}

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

  revalidateKitPaths();
  redirect(await areaPath(`/inv/kits/${data.id}`));
}

type KitPick = {
  asset_id?: unknown;
  model_id?: unknown;
  quantity?: unknown;
};

type KitAssetRow = {
  id: string;
  kind: string;
  status: string;
  deleted_at: string | null;
  model_id: string | null;
  asset_tag: string | null;
};

function parseKitPicks(raw: FormDataEntryValue | null): KitPick[] | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter(
      (item): item is KitPick =>
        Boolean(item) && typeof item === "object",
    );
  } catch {
    return null;
  }
}

export async function addKitItems(
  _prev: KitFormState,
  formData: FormData,
): Promise<KitFormState> {
  const profile = await getProfile();
  if (!profile || !isInvLike(profile.role)) redirect("/no-access");

  const supabase = await createServerClient();
  const kitId = text(formData, "kit_id", 36);
  if (!kitId) return { error: "Missing kit." };

  const picks = parseKitPicks(formData.get("items"));
  if (!picks || picks.length === 0) {
    return { error: "Select at least one asset." };
  }
  if (picks.length > 500) {
    return { error: "Select up to 500 assets at once." };
  }

  const explicitIds: string[] = [];
  const modelPicks = new Map<string, { modelId: string | null; quantity: number }>();
  for (const pick of picks) {
    if (typeof pick.asset_id === "string" && pick.asset_id.trim()) {
      explicitIds.push(pick.asset_id.trim());
      continue;
    }
    if (!("model_id" in pick)) {
      return { error: "Select at least one asset." };
    }
    const modelId =
      typeof pick.model_id === "string" && pick.model_id.trim()
        ? pick.model_id.trim()
        : null;
    const quantity = Number(pick.quantity ?? 1);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 5000) {
      return { error: "Enter a whole number between 1 and 5000." };
    }
    const key = modelId ?? "__none__";
    const existing = modelPicks.get(key);
    modelPicks.set(key, {
      modelId,
      quantity: (existing?.quantity ?? 0) + quantity,
    });
  }

  const uniqueExplicit = [...new Set(explicitIds)];
  const [{ data: kit }, kitItemsResult] = await Promise.all([
    supabase
      .from("kits")
      .select("id")
      .eq("id", kitId)
      .is("deleted_at", null)
      .maybeSingle(),
    supabase.from("kit_items").select("asset_id"),
  ]);
  if (!kit) return { error: "That kit was not found." };
  if (kitItemsResult.error) {
    logServerError("kits.addItems.assignments", kitItemsResult.error);
    return { error: "Could not load kit contents." };
  }
  const assigned = new Set(
    (kitItemsResult.data ?? []).map((row) => row.asset_id as string),
  );
  if (uniqueExplicit.some((id) => assigned.has(id))) {
    return { error: "One of those assets is already in another kit." };
  }

  const modelIds = [
    ...new Set(
      [...modelPicks.values()]
        .map((pick) => pick.modelId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const wantsUnmodelled = [...modelPicks.values()].some(
    (pick) => pick.modelId === null,
  );

  const selectAsset = "id, kind, status, deleted_at, model_id, asset_tag";
  const [explicitResult, candidateResults] = await Promise.all([
    uniqueExplicit.length > 0
      ? supabase.from("assets").select(selectAsset).in("id", uniqueExplicit)
      : Promise.resolve({ data: [] as KitAssetRow[], error: null }),
    Promise.all([
      ...(modelIds.length > 0
        ? [
            fetchAllRows<KitAssetRow>((from, to) =>
              supabase
                .from("assets")
                .select(selectAsset)
                .eq("kind", "serialized")
                .eq("status", "available")
                .is("deleted_at", null)
                .in("model_id", modelIds)
                .order("asset_tag")
                .order("id")
                .range(from, to),
            ),
          ]
        : []),
      ...(wantsUnmodelled
        ? [
            fetchAllRows<KitAssetRow>((from, to) =>
              supabase
                .from("assets")
                .select(selectAsset)
                .eq("kind", "serialized")
                .eq("status", "available")
                .is("deleted_at", null)
                .is("model_id", null)
                .order("asset_tag")
                .order("id")
                .range(from, to),
            ),
          ]
        : []),
    ]),
  ]);

  if (explicitResult.error) {
    logServerError("kits.addItems.check", explicitResult.error);
    return { error: "Could not add those assets to the kit." };
  }
  const explicitRows = (explicitResult.data ?? []) as KitAssetRow[];
  if (
    explicitRows.length !== uniqueExplicit.length ||
    explicitRows.some(
      (asset) =>
        asset.deleted_at ||
        asset.kind !== "serialized" ||
        asset.status !== "available",
    )
  ) {
    return { error: "Only available serialized assets can go into a kit." };
  }
  if (explicitRows.some((asset) => assigned.has(asset.id))) {
    return { error: "One of those assets is already in another kit." };
  }

  const pools = new Map<string, KitAssetRow[]>();
  for (const result of candidateResults) {
    if (result.error) {
      logServerError("kits.addItems.candidates", result.error);
      return { error: "Could not load available assets." };
    }
    for (const asset of result.data) {
      if (assigned.has(asset.id)) continue;
      const key = asset.model_id ?? "__none__";
      const list = pools.get(key) ?? [];
      list.push(asset);
      pools.set(key, list);
    }
  }
  for (const list of pools.values()) {
    list.sort(
      (a, b) =>
        (a.asset_tag ?? "").localeCompare(b.asset_tag ?? "") ||
        a.id.localeCompare(b.id),
    );
  }

  const chosen = new Set(uniqueExplicit);
  const selectedIds = [...uniqueExplicit];
  for (const [key, pick] of modelPicks) {
    const pool = (pools.get(key) ?? []).filter((asset) => !chosen.has(asset.id));
    if (pool.length < pick.quantity) {
      return {
        error: `Only ${pool.length} free ${pool.length === 1 ? "asset is" : "assets are"} available for that model.`,
      };
    }
    for (const asset of pool.slice(0, pick.quantity)) {
      chosen.add(asset.id);
      selectedIds.push(asset.id);
    }
  }
  if (selectedIds.length === 0) {
    return { error: "Select at least one asset." };
  }

  const { error } = await supabase.from("kit_items").insert(
    selectedIds.map((assetId) => ({ kit_id: kitId, asset_id: assetId })),
  );
  if (error) {
    logServerError("kits.addItems.insert", error);
    return {
      error:
        error.code === "23505"
          ? "One of those assets is already in another kit."
          : (friendlyDbError(error) ?? "Could not add those assets to the kit."),
    };
  }

  revalidateKitPaths(kitId);
  return {
    receipt: `Added ${selectedIds.length} ${selectedIds.length === 1 ? "asset" : "assets"} to the kit`,
  };
}

export async function removeKitItems(
  _prev: KitFormState,
  formData: FormData,
): Promise<KitFormState> {
  const profile = await getProfile();
  if (!profile || !isInvLike(profile.role)) redirect("/no-access");

  const supabase = await createServerClient();
  const kitId = text(formData, "kit_id", 36);
  if (!kitId) return { error: "Missing kit." };
  const assetIds = [
    ...new Set(
      formData
        .getAll("asset_ids")
        .filter(
          (value): value is string => typeof value === "string" && value !== "",
        ),
    ),
  ];
  if (assetIds.length === 0) {
    return { error: "Select at least one asset to remove." };
  }

  const { error } = await supabase
    .from("kit_items")
    .delete()
    .eq("kit_id", kitId)
    .in("asset_id", assetIds);
  if (error) {
    logServerError("kits.removeItems", error);
    return {
      error: friendlyDbError(error) ?? "Could not remove those assets from the kit.",
    };
  }

  revalidateKitPaths(kitId);
  return {
    receipt: `Removed ${assetIds.length} ${assetIds.length === 1 ? "asset" : "assets"} from the kit`,
  };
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

  revalidateKitPaths(kitId);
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

  // Archive the kit and release its assets so they can live in another kit;
  // the archived row stays for audit/history.
  const [{ error: itemsError }, { error }] = await Promise.all([
    supabase.from("kit_items").delete().eq("kit_id", kitId),
    supabase
      .from("kits")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", kitId)
      .is("deleted_at", null),
  ]);
  if (error || itemsError) {
    logServerError("kits.delete", error ?? itemsError);
    return fail("Could not archive the kit.", `/inv/kits/${kitId}`);
  }

  revalidateKitPaths();
  redirect(
    await areaPath(`/inv/kits?ok=${encodeURIComponent("Kit archived")}`),
  );
}
