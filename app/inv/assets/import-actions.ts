"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { generateAssetTag, rootCategoryCode } from "@/lib/assets";
import {
  bulkKey,
  findModelForImport,
  parseAssetCsv,
  type AssetImportRow,
} from "@/lib/import";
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

type ExistingAsset = {
  id: string;
  kind: AssetKind;
};

// Raw Postgres text is unreadable and leaks schema names.
function saveErrorMessage(error: { code?: string; message: string }): string {
  if (error.code === "23505") {
    if (error.message.includes("assets_serial_number_key")) {
      return "An asset with that serial number already exists.";
    }
    return "An asset with that tag already exists.";
  }
  return "Could not save this row.";
}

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
  if (parsed.rows.length === 0) {
    return {
      created: 0,
      updated: 0,
      failed: parsed.errors.length,
      errors: parsed.errors,
    };
  }

  const supabase = await createServerClient();

  const [
    categoriesRes,
    modelsRes,
    locationsRes,
    suppliersRes,
    assetsRes,
    purchasesRes,
  ] = await Promise.all([
    fetchAllRows<CategoryRow>((from, to) =>
      supabase
        .from("categories")
        .select("id, name, parent_id, code")
        .order("id")
        .range(from, to),
    ),
    fetchAllRows<{ id: string; name: string; category_id: string }>(
      (from, to) =>
        supabase
          .from("models")
          .select("id, name, category_id")
          .order("id")
          .range(from, to),
    ),
    fetchAllRows<{ id: string; name: string }>((from, to) =>
      supabase.from("locations").select("id, name").order("id").range(from, to),
    ),
    fetchAllRows<{ id: string; name: string }>((from, to) =>
      supabase
        .from("suppliers")
        .select("id, name")
        .is("deleted_at", null)
        .order("id")
        .range(from, to),
    ),
    fetchAllRows<{
      id: string;
      asset_tag: string | null;
      kind: AssetKind;
      name: string | null;
      model_id: string | null;
      location_id: string | null;
    }>((from, to) =>
      supabase
        .from("assets")
        .select("id, asset_tag, kind, name, model_id, location_id")
        .order("id")
        .range(from, to),
    ),
    fetchAllRows<{
      id: string;
      supplier_id: string | null;
      invoice_no: string | null;
      purchase_date: string | null;
    }>((from, to) =>
      supabase
        .from("purchases")
        .select("id, supplier_id, invoice_no, purchase_date")
        .order("id")
        .range(from, to),
    ),
  ]);

  // Without the catalog, every lookup misses and the import would create
  // duplicate categories, models, locations and assets. Stop before writing.
  const lookupError = [
    categoriesRes,
    modelsRes,
    locationsRes,
    suppliersRes,
    assetsRes,
    purchasesRes,
  ].find(
    (result) => result.error,
  );
  if (lookupError) {
    logServerError("assets.import.lookup", lookupError.error);
    return {
      created: 0,
      updated: 0,
      failed: 0,
      errors: ["Could not read the inventory, so nothing was imported."],
    };
  }

  const categories: CategoryRow[] = categoriesRes.data;
  const models = new Map(
    modelsRes.data.map((m) => [
      `${m.category_id}::${m.name.toLowerCase()}`,
      m.id,
    ]),
  );
  const locations = new Map(
    locationsRes.data.map((l) => [l.name.toLowerCase(), l.id]),
  );
  const assetsByTag = new Map<string, ExistingAsset>(
    assetsRes.data
      .filter((a) => a.asset_tag)
      .map((a) => [
        (a.asset_tag as string).toLowerCase(),
        { id: a.id, kind: a.kind },
      ]),
  );
  // Bulk rows carry no tag, so re-import matches them on model + name + location.
  const bulkByKey = new Map<string, string>(
    assetsRes.data
      .filter((a) => a.kind === "bulk")
      .map((a) => [bulkKey(a.name ?? "", a.model_id, a.location_id), a.id]),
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

  const findCategory = async (name: string): Promise<CategoryRow> => {
    const found = byCategoryName.get(name.toLowerCase());
    if (!found) {
      throw new Error(
        `Category "${name}" does not exist. Add it in the Catalog first.`,
      );
    }
    if (found.code) return found;

    // A category typed into the catalog can have no code, and blank-tag rows
    // need one to build a tag. Fill it in on first use.
    const code = derivedCode(name, takenCodes);
    const { data, error } = await supabase
      .from("categories")
      .update({ code })
      .eq("id", found.id)
      .select("id, name, parent_id, code")
      .single();
    if (error || !data) throw new Error("Could not assign a category code.");
    categories[categories.findIndex((c) => c.id === found.id)] =
      data as CategoryRow;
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

    // Same model filed deeper in this branch: use it instead of forking a copy
    // under the parent category.
    const existing = findModelForImport(
      modelsRes.data,
      categories,
      category.id,
      row.model,
    );
    if (existing) {
      models.set(key, existing);
      return existing;
    }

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

  // Suppliers arrive as names; find or create by name, case-insensitive.
  const supplierBy = new Map<string, string>(
    ((suppliersRes.data ?? []) as { id: string; name: string }[]).map((row) => [
      row.name.trim().toLowerCase(),
      row.id,
    ]),
  );
  const ensureSupplier = async (name: string): Promise<string | null> => {
    if (!name?.trim()) return null;
    const key = name.trim().toLowerCase();
    if (key === "") return null;
    const found = supplierBy.get(key);
    if (found) return found;
    const { data, error } = await supabase
      .from("suppliers")
      .insert({ name: name.trim() })
      .select("id")
      .single();
    if (error || !data) throw new Error(`Could not create the supplier ${name}.`);
    supplierBy.set(key, data.id as string);
    return data.id as string;
  };

  // One purchase per supplier + invoice + date, shared with the form.
  const purchaseBy = new Map<string, string>();
  const purchaseKey = (
    supplierId: string | null,
    invoice: string | null,
    purchaseDate: string | null,
  ) => `${supplierId ?? ""}|${invoice ?? ""}|${purchaseDate ?? ""}`;
  for (const row of (purchasesRes.data ?? []) as {
    id: string;
    supplier_id: string | null;
    invoice_no: string | null;
    purchase_date: string | null;
  }[]) {
    purchaseBy.set(
      purchaseKey(row.supplier_id, row.invoice_no, row.purchase_date),
      row.id,
    );
  }
  const ensurePurchase = async (
    supplierId: string | null,
    invoice: string | null,
    purchaseDate: string | null,
  ): Promise<string | null> => {
    if (!supplierId && !invoice && !purchaseDate) return null;
    const key = purchaseKey(supplierId, invoice, purchaseDate);
    const found = purchaseBy.get(key);
    if (found) return found;
    const { data, error } = await supabase
      .from("purchases")
      .insert({
        supplier_id: supplierId,
        invoice_no: invoice,
        purchase_date: purchaseDate,
      })
      .select("id")
      .single();
    if (error || !data) throw new Error("Could not create the purchase.");
    purchaseBy.set(key, data.id as string);
    return data.id as string;
  };

  const findLocation = (name: string): string => {
    const found = locations.get(name.toLowerCase());
    if (!found) {
      throw new Error(
        `Location "${name}" does not exist. Add it in Locations first.`,
      );
    }
    return found;
  };

  for (const row of parsed.rows) {
    try {
      const category = row.category
        ? await findCategory(row.category)
        : null;
      const modelId = await ensureModel(row, category);
      const locationId = row.location ? findLocation(row.location) : null;

      let parentKitId: string | null = null;
      if (row.parent_kit) {
        const parent = assetsByTag.get(row.parent_kit.toLowerCase());
        if (!parent) throw new Error(`Parent kit ${row.parent_kit} not found.`);
        if (parent.kind !== "kit") {
          throw new Error(`Parent ${row.parent_kit} is not a kit.`);
        }
        parentKitId = parent.id;
      }

      const tagged = row.asset_tag
        ? assetsByTag.get(row.asset_tag.toLowerCase())
        : undefined;
      let existing: ExistingAsset | undefined = tagged;
      if (!existing && row.kind === "bulk") {
        const id = bulkByKey.get(bulkKey(row.name, modelId, locationId));
        if (id) existing = { id, kind: "bulk" };
      }
      const kind: AssetKind = existing?.kind ?? row.kind;
      if (existing && existing.kind !== row.kind) {
        throw new Error(
          `Tag ${row.asset_tag} belongs to a ${existing.kind} asset.`,
        );
      }

      let assetTag: string | null = row.asset_tag || null;
      if (kind !== "bulk" && !assetTag) {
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

      const supplierId = await ensureSupplier(row.vendor);
      const purchaseId = await ensurePurchase(
        supplierId,
        row.invoice_no || null,
        row.purchase_date || null,
      );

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
        purchase_id: purchaseId,
        purchase_cost: row.purchase_cost,
        case_number: row.case_number || null,
        warranty_until: row.warranty_until || null,
        notes: row.notes || null,
        barcode: row.barcode || null,
        supplier_serial: row.supplier_serial || null,
      };

      if (existing) {
        const { error } = await supabase
          .from("assets")
          .update(payload)
          .eq("id", existing.id);
        if (error) {
          logServerError("assets.import.save", error);
          throw new Error(saveErrorMessage(error));
        }
        updated++;
      } else {
        const { data, error } = await supabase
          .from("assets")
          .insert({ ...payload, kind })
          .select("id")
          .single();
        if (error) {
          logServerError("assets.import.save", error);
          throw new Error(saveErrorMessage(error));
        }
        if (data) {
          const id = data.id as string;
          if (assetTag) assetsByTag.set(assetTag.toLowerCase(), { id, kind });
          if (kind === "bulk") {
            bulkByKey.set(bulkKey(row.name, modelId, locationId), id);
          }
        }
        created++;
      }
    } catch (e) {
      logServerError("assets.import", e);
      errors.push(`row ${row.row}: ${(e as Error).message}`);
    }
  }

  revalidatePath("/inv/assets");
  revalidatePath("/inv/catalog");
  return { created, updated, failed: errors.length, errors };
}
