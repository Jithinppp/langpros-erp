"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { generateAssetTag, rootCategoryCode } from "@/lib/assets";
import { categoryScope } from "@/lib/categories";
import {
  ASSET_KINDS,
  ASSET_STATUSES,
  CONDITIONS,
  OWNERSHIPS,
  type AssetKind,
  type AssetStatus,
  type Condition,
  type Ownership,
} from "@/lib/types";
import {
  ValidationError,
  date,
  number,
  oneOf,
  text,
} from "@/lib/validate";
import { logServerError } from "@/lib/errors";
import { areaPath } from "@/lib/area.server";
import { savePurchase } from "@/lib/purchase-server";

export type AssetFormState = { error?: string } | undefined;

export type AssetHit = {
  id: string;
  name: string | null;
  asset_tag: string | null;
};

export type ModelHit = {
  id: string;
  name: string;
  make: string | null;
  category_id: string;
};

// Every model filed under a category, including the categories below it.
export async function modelsInCategory(
  categoryId: string,
): Promise<ModelHit[]> {
  const supabase = await createServerClient();
  const { data: cats } = await supabase
    .from("categories")
    .select("id, parent_id");
  const scope = categoryScope(cats ?? [], categoryId);
  if (scope.length === 0) return [];

  const { data } = await supabase
    .from("models")
    .select("id, name, make, category_id")
    .in("category_id", scope)
    .order("name")
    .limit(500);

  return (data as ModelHit[]) ?? [];
}

// Typeahead for the asset picker. Searches the database so the client never
// has to download the whole inventory.
export async function searchAssets(query: string): Promise<AssetHit[]> {
  const supabase = await createServerClient();
  const q = query.trim().replace(/[,%()]/g, " ");

  let result = supabase
    .from("assets")
    .select("id, name, asset_tag")
    .neq("kind", "bulk")
    .order("name")
    .limit(25);

  if (q.length >= 2) {
    result = result.or(
      `name.ilike.%${q}%,asset_tag.ilike.%${q}%,serial_number.ilike.%${q}%,barcode.ilike.%${q}%,supplier_serial.ilike.%${q}%`,
    );
  }

  const { data } = await result;
  return (data as AssetHit[]) ?? [];
}

type Supabase = Awaited<ReturnType<typeof createServerClient>>;

async function tagPrefixFor(
  supabase: Supabase,
  kind: AssetKind,
  modelId: string | null,
): Promise<string | null> {
  if (kind === "kit") return "KIT";
  if (!modelId) return null;

  const { data: model } = await supabase
    .from("models")
    .select("category_id")
    .eq("id", modelId)
    .single();
  if (!model) return null;

  const { data: categories } = await supabase
    .from("categories")
    .select("id, parent_id, code");
  return rootCategoryCode(categories ?? [], model.category_id);
}

function editableFields(formData: FormData, kind: AssetKind) {
  return {
    kind,
    name: text(formData, "name", 120),
    model_id: text(formData, "model_id"),
    serial_number:
      kind === "serialized" ? text(formData, "serial_number", 80) : null,
    barcode: text(formData, "barcode", 80),
    supplier_serial: text(formData, "supplier_serial", 80),
    quantity:
      kind === "bulk"
        ? (number(formData, "quantity", "Quantity", { min: 0, max: 100000, integer: true }) ??
          0)
        : 1,
    min_stock:
      kind === "bulk"
        ? (number(formData, "min_stock", "Min stock", { min: 0, max: 100000, integer: true }) ??
          0)
        : 0,
    status: oneOf<AssetStatus>(
      formData,
      "status",
      "Status",
      ASSET_STATUSES,
      "available",
    ),
    condition: oneOf<Condition>(
      formData,
      "condition",
      "Condition",
      CONDITIONS,
      "good",
    ),
    ownership: oneOf<Ownership>(
      formData,
      "ownership",
      "Ownership",
      OWNERSHIPS,
      "owned",
    ),
    location_id: text(formData, "location_id"),
    purchase_cost: number(formData, "purchase_cost", "Purchase cost", {
      min: 0,
      max: 100000000,
    }),
    case_number: text(formData, "case_number", 60),
    warranty_until: date(formData, "warranty_until", "Warranty until"),
    notes: text(formData, "notes", 2000),
  };
}

export async function createAsset(
  _prev: AssetFormState,
  formData: FormData,
): Promise<AssetFormState> {
  let assetTag: string | null = null;
  let assetName: string | null = null;
  try {
    const supabase = await createServerClient();
    const kind = oneOf<AssetKind>(
      formData,
      "kind",
      "Kind",
      ASSET_KINDS,
    );
    const fields = editableFields(formData, kind);
    if (!fields.name) return { error: "Name is required." };
    const savedPurchase = await savePurchase(supabase, formData);
    if ("error" in savedPurchase) return { error: savedPurchase.error };
    assetName = fields.name;
    assetTag = null;
    if (kind !== "bulk") {
      const code = await tagPrefixFor(supabase, kind, fields.model_id);
      if (!code) {
        return {
          error:
            "Could not determine a tag prefix — pick a model with a coded category.",
        };
      }
      const { data, error: seqErr } = await supabase.rpc("next_asset_tag");
      if (seqErr || !data) {
        logServerError("assets.next_asset_tag", seqErr);
        return { error: "Could not generate an asset tag. Try again." };
      }
      assetTag = generateAssetTag(code, data);
    }

    const { error } = await supabase
      .from("assets")
      .insert({
        ...fields,
        purchase_id: savedPurchase.id,
        asset_tag: assetTag,
      });

    if (error) {
      if (error.code === "23505") {
        if (error.message.includes("assets_serial_number_key")) {
          return { error: "An asset with that serial number already exists." };
        }
        return { error: "An asset with that tag already exists." };
      }
      logServerError("assets.create", error);
      return {
        error: "Could not save the asset. Check the values and try again.",
      };
    }
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }
  const label = assetTag ?? assetName ?? "asset";
  redirect(await areaPath(`/inv/assets?ok=${encodeURIComponent(`Asset added · ${label}`)}`));
}

export async function updateAsset(
  _prev: AssetFormState,
  formData: FormData,
): Promise<AssetFormState> {
  const id = text(formData, "id");
  try {
    const supabase = await createServerClient();
    if (!id) return { error: "Missing asset id." };

    // Kind is immutable after creation; trust the stored value, not the form.
    const { data: existing } = await supabase
      .from("assets")
      .select("kind, status")
      .eq("id", id)
      .single();
    if (!existing) return { error: "Asset not found." };
    const kind = existing.kind;

    const fields = editableFields(formData, kind);
    if (!fields.name) return { error: "Name is required." };
    const savedPurchase = await savePurchase(supabase, formData);
    if ("error" in savedPurchase) return { error: savedPurchase.error };
    // While a checkout is open, the checkout owns the status. Letting the
    // form free the item here would put the same gear on two jobs.
    if (fields.status !== existing.status) {
      const { count } = await supabase
        .from("checkouts")
        .select("id", { head: true, count: "exact" })
        .eq("asset_id", id)
        .is("checked_in_at", null);
      if (count) fields.status = existing.status;
    }

    const { error } = await supabase
      .from("assets")
      .update({ ...fields, purchase_id: savedPurchase.id })
      .eq("id", id);

    if (error) {
      if (
        error.code === "23505" &&
        error.message.includes("assets_serial_number_key")
      ) {
        return { error: "An asset with that serial number already exists." };
      }
      logServerError("assets.update", error);
      return {
        error: "Could not save the changes. Check the values and try again.",
      };
    }
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }
  const savedName = text(formData, "name", 120);
  redirect(
    await areaPath(
      `/inv/assets/${id}?ok=${encodeURIComponent(
        savedName ? `Changes saved · ${savedName}` : "Changes saved",
      )}`,
    ),
  );
}

export async function deleteAsset(formData: FormData) {
  const supabase = await createServerClient();
  const id = text(formData, "id");
  if (!id) return;

  // Soft delete through the database door: the row and its photos stay,
  // hidden by the INV policy, and the asset leaves every project gear list.
  const { data: removed, error } = await supabase.rpc("soft_delete_asset", {
    p_asset: id,
  });

  if (error) {
    logServerError("assets.delete", error);
    redirect(
      await areaPath(
        `/inv/assets/${id}?error=${encodeURIComponent(
          error.message || "Could not delete the asset.",
        )}`,
      ),
    );
  }

  const removedCount = removed ?? 0;
  const message =
    removedCount > 0
      ? `Deleted the asset. It came off ${removedCount} project ${
          removedCount === 1 ? "gear list" : "gear lists"
        }.`
      : "Deleted the asset.";
  redirect(await areaPath(`/inv/assets?ok=${encodeURIComponent(message)}`));
}

// Permanent delete from the Archived page: only rows already soft-deleted
// can go, so a live asset still needs its normal delete first.
export async function hardDeleteAssets(
  formData: FormData,
): Promise<{ error?: string; receipt?: string }> {
  const supabase = await createServerClient();
  const ids = (formData.get("ids")?.toString() ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (ids.length === 0) return { error: "Select at least one asset." };

  const { error } = await supabase.rpc("hard_delete_assets", { p_ids: ids });
  if (error) {
    logServerError("assets.hardDelete", error);
    return { error: error.message || "Could not delete the asset." };
  }

  revalidatePath("/inv/assets/archived");
  revalidatePath("/inv/assets");
  return {
    receipt: `${ids.length} ${ids.length === 1 ? "asset" : "assets"}`,
  };
}
