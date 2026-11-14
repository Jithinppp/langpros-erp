"use server";

import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { generateAssetTag, rootCategoryCode } from "@/lib/assets";
import type {
  AssetKind,
  AssetStatus,
  Condition,
  Ownership,
} from "@/lib/types";

export type AssetFormState = { error?: string } | undefined;

function str(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}

function num(formData: FormData, key: string): number | null {
  const v = str(formData, key);
  if (v === null) return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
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
    name: str(formData, "name"),
    model_id: str(formData, "model_id"),
    serial_number: kind === "serialized" ? str(formData, "serial_number") : null,
    quantity: kind === "bulk" ? (num(formData, "quantity") ?? 0) : 1,
    min_stock: kind === "bulk" ? (num(formData, "min_stock") ?? 0) : 0,
    status: (str(formData, "status") as AssetStatus) ?? "available",
    condition: (str(formData, "condition") as Condition) ?? "good",
    ownership: (str(formData, "ownership") as Ownership) ?? "owned",
    location_id: str(formData, "location_id"),
    purchase_date: str(formData, "purchase_date"),
    purchase_cost: num(formData, "purchase_cost"),
    vendor: str(formData, "vendor"),
    invoice_no: str(formData, "invoice_no"),
    case_number: str(formData, "case_number"),
    warranty_until: str(formData, "warranty_until"),
    notes: str(formData, "notes"),
  };
}

export async function createAsset(
  _prev: AssetFormState,
  formData: FormData,
): Promise<AssetFormState> {
  const supabase = await createServerClient();
  const kind = str(formData, "kind") as AssetKind | null;
  if (!kind) return { error: "Kind is required." };

  let assetTag: string | null = null;
  if (kind !== "bulk") {
    const code = await tagPrefixFor(supabase, kind, str(formData, "model_id"));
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
    .insert({ ...editableFields(formData, kind), asset_tag: assetTag });

  if (error) {
    if (error.code === "23505") {
      return { error: "An asset with that tag already exists." };
    }
    return { error: error.message };
  }
  redirect("/inv/assets");
}

export async function updateAsset(
  _prev: AssetFormState,
  formData: FormData,
): Promise<AssetFormState> {
  const supabase = await createServerClient();
  const id = str(formData, "id");
  if (!id) return { error: "Missing asset id." };
  const kind = str(formData, "kind") as AssetKind;

  const { error } = await supabase
    .from("assets")
    .update(editableFields(formData, kind))
    .eq("id", id);

  if (error) return { error: error.message };
  redirect("/inv/assets");
}

export async function deleteAsset(formData: FormData) {
  const supabase = await createServerClient();
  const id = str(formData, "id");
  if (!id) return;

  const { error } = await supabase.from("assets").delete().eq("id", id);
  if (error) {
    redirect(`/inv/assets?error=${encodeURIComponent(error.message)}`);
  }
  redirect("/inv/assets");
}
