"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { generateAssetTag, rootCategoryCode } from "@/lib/assets";
import { parseAssetCsv, type AssetImportRow } from "@/lib/import";
import { logServerError } from "@/lib/errors";
import type { AssetKind } from "@/lib/types";

const MAX_BYTES = 2 * 1024 * 1024;

export type ImportResult = {
  created: number;
  updated: number;
  failed: number;
  errors: string[];
};

type CategoryRow = {
  id: string;
  name: string;
  parent_id: string | null;
  code: string | null;
};

function derivedCode(name: string, taken: Set<string>): string {
  const base =
    name
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 3) || "CAT";
  let code = base;
  let n = 2;
  while (taken.has(code)) code = `${base}${n++}`;
  taken.add(code);
  return code;
}

export async function importAssets(
  _prev: ImportResult | undefined,
  formData: FormData,
): Promise<ImportResult> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { created: 0, updated: 0, failed: 0, errors: ["Choose a CSV file."] };
  }
  if (file.size > MAX_BYTES) {
    return {
      created: 0,
      updated: 0,
      failed: 0,
      errors: ["That file is larger than 2 MB."],
    };
  }

  const parsed = parseAssetCsv(await file.text());
  const supabase = await createServerClient();

  const [categoriesRes, modelsRes, locationsRes, assetsRes] = await Promise.all([
    supabase.from("categories").select("id, name, parent_id, code"),
    supabase.from("models").select("id, name, category_id"),
    supabase.from("locations").select("id, name"),
    supabase.from("assets").select("id, asset_tag, kind"),
  ]);

  const categories: CategoryRow[] = categoriesRes.data ?? [];
  const models = new Map(
    (modelsRes.data ?? []).map((m) => [
      `${m.category_id}::${m.name.toLowerCase()}`,
      m.id as string,
    ]),
  );
  const locations = new Map(
    (locationsRes.data ?? []).map((l) => [l.name.toLowerCase(), l.id as string]),
  );
  const assetsByTag = new Map(
    (assetsRes.data ?? [])
      .filter((a) => a.asset_tag)
      .map((a) => [
        (a.asset_tag as string).toLowerCase(),
        { id: a.id as string, kind: a.kind as AssetKind },
      ]),
  );
  const takenCodes = new Set(
    categories.map((c) => (c.code ?? "").toUpperCase()).filter(Boolean),
  );

  const categoryByName = () =>
    new Map(categories.map((c) => [c.name.toLowerCase(), c]));
  let byCategoryName = categoryByName();

  const errors: string[] = [
    ...(parsed.errors.length ? parsed.errors : []),
  ];
  let created = 0;
  let updated = 0;

  const ensureCategory = async (name: string): Promise<CategoryRow> => {
    const found = byCategoryName.get(name.toLowerCase());
    if (found) return found;

    const code = derivedCode(name, takenCodes);
    const { data, error } = await supabase
      .from("categories")
      .insert({ name, code })
      .select("id, name, parent_id, code")
      .single();
    if (error || !data) throw new Error("Could not create the category.");
    categories.push(data as CategoryRow);
    byCategoryName = categoryByName();
    return data as CategoryRow;
  };

  const ensureModel = async (
    row: AssetImportRow,
    category: CategoryRow | null,
  ): Promise<string | null> => {
    if (!row.model) return null;
    if (!category) {
      throw new Error("Category is required when a model is named.");
    }
    const key = `${category.id}::${row.model.toLowerCase()}`;
    const found = models.get(key);
    if (found) return found;

    const { data, error } = await supabase
      .from("models")
      .insert({
        category_id: category.id,
        name: row.model,
        make: row.make || null,
      })
      .select("id")
      .single();
    if (error || !data) throw new Error("Could not create the model.");
    models.set(key, data.id as string);
    return data.id as string;
  };

  const ensureLocation = async (name: string): Promise<string | null> => {
    if (!name) return null;
    const found = locations.get(name.toLowerCase());
    if (found) return found;
    const { data, error } = await supabase
      .from("locations")
      .insert({ name })
      .select("id")
      .single();
    if (error || !data) throw new Error("Could not create the location.");
    locations.set(name.toLowerCase(), data.id as string);
    return data.id as string;
  };

  for (const row of parsed.rows) {
    try {
      const category = row.category
        ? await ensureCategory(row.category)
        : null;
      const modelId = await ensureModel(row, category);
      const locationId = await ensureLocation(row.location);

      let parentKitId: string | null = null;
      if (row.parent_kit) {
        const parent = assetsByTag.get(row.parent_kit.toLowerCase());
        if (!parent) throw new Error(`Parent kit ${row.parent_kit} not found.`);
        if (parent.kind !== "kit") {
          throw new Error(`Parent ${row.parent_kit} is not a kit.`);
        }
        parentKitId = parent.id;
      }

      const existing = row.asset_tag
        ? assetsByTag.get(row.asset_tag.toLowerCase())
        : undefined;
      const kind: AssetKind = existing?.kind ?? row.kind;

      let assetTag: string | null = null;
      if (kind !== "bulk") {
        if (row.asset_tag) {
          assetTag = row.asset_tag;
        } else {
          const prefix =
            kind === "kit"
              ? "KIT"
              : modelId && category
                ? rootCategoryCode(categories, category.id)
                : null;
          if (!prefix) {
            throw new Error("Add a model with a coded category to generate a tag.");
          }
          const { data, error } = await supabase.rpc("next_asset_tag");
          if (error || !data) {
            throw new Error("Could not generate an asset tag.");
          }
          assetTag = generateAssetTag(prefix, data as number);
        }
      }

      const payload = {
        model_id: modelId,
        name: row.name || null,
        asset_tag: assetTag,
        serial_number: kind === "serialized" ? row.serial_number || null : null,
        quantity: kind === "bulk" ? row.quantity : 1,
        min_stock: kind === "bulk" ? row.min_stock : 0,
        status: row.status,
        condition: row.condition,
        ownership: row.ownership,
        location_id: locationId,
        parent_kit_id: parentKitId,
        purchase_date: row.purchase_date || null,
        purchase_cost: row.purchase_cost,
        vendor: row.vendor || null,
        invoice_no: row.invoice_no || null,
        case_number: row.case_number || null,
        warranty_until: row.warranty_until || null,
        notes: row.notes || null,
      };

      if (existing) {
        const { error } = await supabase
          .from("assets")
          .update(payload)
          .eq("id", existing.id);
        if (error) throw new Error(error.message);
        updated++;
      } else {
        const { data, error } = await supabase
          .from("assets")
          .insert({ ...payload, kind })
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        if (assetTag && data) {
          assetsByTag.set(assetTag.toLowerCase(), {
            id: data.id as string,
            kind,
          });
        }
        created++;
      }
    } catch (e) {
      logServerError("assets.import", e);
      errors.push(`row ${row.row}: ${(e as Error).message}`);
    }
  }

  revalidatePath("/inv/assets");
  return { created, updated, failed: errors.length, errors };
}
