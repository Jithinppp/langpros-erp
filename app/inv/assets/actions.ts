"use server";

import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { generateAssetTag, rootCategoryCode } from "@/lib/assets";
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

export type AssetFormState = { error?: string } | undefined;

export type AssetHit = {
  id: string;
  name: string | null;
  asset_tag: string | null;
};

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
      `name.ilike.%${q}%,asset_tag.ilike.%${q}%,serial_number.ilike.%${q}%`,
    );
  }

  const { data } = await result;
  return (data as AssetHit[]) ?? [];
}

function str(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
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
    model_id: str(formData, "model_id"),
    serial_number:
      kind === "serialized" ? text(formData, "serial_number", 80) : null,
    quantity:
      kind === "bulk"
        ? (number(formData, "quantity", "Quantity", { min: 0, max: 100000 }) ??
          0)
        : 1,
    min_stock:
      kind === "bulk"
        ? (number(formData, "min_stock", "Min stock", { min: 0, max: 100000 }) ??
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
    location_id: str(formData, "location_id"),
    purchase_date: date(formData, "purchase_date", "Purchase date"),
    purchase_cost: number(formData, "purchase_cost", "Purchase cost", {
      min: 0,
      max: 100000000,
    }),
    vendor: text(formData, "vendor", 120),
    invoice_no: text(formData, "invoice_no", 60),
    case_number: text(formData, "case_number", 60),
    warranty_until: date(formData, "warranty_until", "Warranty until"),
    notes: text(formData, "notes", 2000),
  };
}

export async function createAsset(
  _prev: AssetFormState,
  formData: FormData,
): Promise<AssetFormState> {
  try {
    const supabase = await createServerClient();
    const kind = oneOf<AssetKind>(
      formData,
      "kind",
      "Kind",
      ASSET_KINDS,
    );
    const fields = editableFields(formData, kind);

    let assetTag: string | null = null;
    if (kind !== "bulk") {
      const code = await tagPrefixFor(supabase, kind, fields.model_id);
      if (!code) {
        return {
          error:
            "Could not determine a tag prefix — pick a model with a coded category.",
        };
      }
      const { data } = await supabase.rpc("next_asset_tag");
      assetTag = generateAssetTag(code, data ?? 0);
    }

    const { error } = await supabase
      .from("assets")
      .insert({ ...fields, asset_tag: assetTag });

    if (error) {
      if (error.code === "23505") {
        if (error.message.includes("assets_serial_number_key")) {
          return { error: "An asset with that serial number already exists." };
        }
        return { error: "An asset with that tag already exists." };
      }
      return { error: error.message };
    }
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }
  redirect("/inv/assets");
}

export async function updateAsset(
  _prev: AssetFormState,
  formData: FormData,
): Promise<AssetFormState> {
  const id = str(formData, "id");
  try {
    const supabase = await createServerClient();
    if (!id) return { error: "Missing asset id." };

    // Kind is immutable after creation; trust the stored value, not the form.
    const { data: existing } = await supabase
      .from("assets")
      .select("kind")
      .eq("id", id)
      .single();
    if (!existing) return { error: "Asset not found." };
    const kind = existing.kind;

    const { error } = await supabase
      .from("assets")
      .update(editableFields(formData, kind))
      .eq("id", id);

    if (error) {
      if (
        error.code === "23505" &&
        error.message.includes("assets_serial_number_key")
      ) {
        return { error: "An asset with that serial number already exists." };
      }
      return { error: error.message };
    }
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }
  redirect(`/inv/assets/${id}`);
}

export async function deleteAsset(formData: FormData) {
  const supabase = await createServerClient();
  const id = str(formData, "id");
  if (!id) return;

  // Remove Storage objects first; the DB row delete cascades asset_images.
  const { data: images } = await supabase
    .from("asset_images")
    .select("storage_path")
    .eq("asset_id", id);
  const paths = (images ?? []).map((i) => i.storage_path);
  if (paths.length > 0) {
    await supabase.storage.from("asset-images").remove(paths);
  }

  const { error } = await supabase.from("assets").delete().eq("id", id);
  if (error) {
    redirect(`/inv/assets?error=${encodeURIComponent(error.message)}`);
  }
  redirect("/inv/assets");
}
