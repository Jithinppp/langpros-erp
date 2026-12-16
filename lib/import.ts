// Pure CSV-row parsing/validation for asset import. No DB access here, so it
// is unit-testable; the server action maps the typed rows onto Supabase.

import { categoryScope } from "./categories";
import { CSV_COLUMNS, OPTIONAL_CSV_COLUMNS, parseCsv } from "./csv";
import {
  ASSET_KINDS,
  ASSET_STATUSES,
  CONDITIONS,
  OWNERSHIPS,
  type AssetKind,
  type AssetStatus,
  type Category,
  type Condition,
  type Ownership,
} from "./types";

export const MAX_ROWS = 5000;

// Printable ASCII, 26 bytes: Code 128B cannot encode non-ASCII and the QR
// encoder stops at 26 bytes, so a longer or accented tag 500s the label page.
const TAG_RE = /^[\x20-\x7E]{1,26}$/;

// Bulk assets have no tag, so re-import identifies them by what the export
// writes: model, name and location. Must match how the import action builds
// its lookup map.
export function bulkKey(
  name: string,
  modelId: string | null,
  locationId: string | null,
): string {
  return `${modelId ?? ""}::${name.trim().toLowerCase()}::${locationId ?? ""}`;
}

// A row names its model; if that model already lives in this category or a
// branch of it, reuse it. Keying models by (category, name) forked a second
// copy of every model whenever a sheet imported under a parent category, and
// the copies pulled the assets out of their real subcategory.
export function findModelForImport(
  existing: { id: string; name: string; category_id: string }[],
  categories: Pick<Category, "id" | "parent_id">[],
  categoryId: string,
  name: string,
): string | null {
  const key = name.trim().toLowerCase();
  const same = existing.filter((m) => m.name.trim().toLowerCase() === key);
  const exact = same.find((m) => m.category_id === categoryId);
  if (exact) return exact.id;

  const below = new Set(categoryScope(categories, categoryId));
  const inBranch = same.find(
    (m) =>
      below.has(m.category_id) ||
      categoryScope(categories, m.category_id).includes(categoryId),
  );
  return inBranch?.id ?? null;
}

export type AssetImportRow = {
  row: number;
  asset_tag: string;
  kind: AssetKind;
  name: string;
  category: string;
  model: string;
  make: string;
  serial_number: string;
  quantity: number;
  min_stock: number;
  status: AssetStatus;
  condition: Condition;
  ownership: Ownership;
  location: string;
  parent_kit: string;
  purchase_date: string;
  purchase_cost: number | null;
  vendor: string;
  invoice_no: string;
  case_number: string;
  warranty_until: string;
  notes: string;
  barcode: string;
  supplier_serial: string;
};

function enumOrDefault<T extends string>(
  allowed: readonly T[],
  raw: string,
  label: string,
  fallback: T,
): T {
  const value = raw.toLowerCase();
  if (!value) return fallback;
  if ((allowed as readonly string[]).includes(value)) return value as T;
  throw new Error(`${label} must be one of ${allowed.join(", ")}.`);
}

function optionalDate(raw: string, label: string): string {
  if (!raw) return "";
  const parsed = new Date(`${raw}T00:00:00Z`);
  // Date.parse accepts 2024-02-31 and rolls it into March; round-trip the
  // string so only real calendar dates pass.
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(raw) ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== raw
  ) {
    throw new Error(`${label} must be a valid date (YYYY-MM-DD).`);
  }
  return raw;
}

function optionalNumber(raw: string, label: string): number | null {
  if (!raw) return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`${label} must be a non-negative number.`);
  }
  return parsed;
}

function optionalInteger(raw: string, label: string): number | null {
  const value = optionalNumber(raw, label);
  if (value !== null && !Number.isInteger(value)) {
    throw new Error(`${label} must be a whole number.`);
  }
  return value;
}

export function parseAssetCsv(text: string): {
  rows: AssetImportRow[];
  errors: string[];
} {
  // Lines starting with "#" are notes (the template puts its format hints
  // there), not data; drop them before the header is read.
  const table = parseCsv(text).filter(
    (cells) => !(cells[0] ?? "").trim().startsWith("#"),
  );
  if (table.length === 0) return { rows: [], errors: ["The file is empty."] };

  const headers = table[0].map((h) =>
    h.trim().toLowerCase().replace(/\s+/g, "_"),
  );

  if (table.length - 1 > MAX_ROWS) {
    return {
      rows: [],
      errors: [`Too many rows; the limit is ${MAX_ROWS}.`],
    };
  }

  // A partial sheet would blank the columns it omits on every matched row.
  const missing = CSV_COLUMNS.filter(
    (column) =>
      !(OPTIONAL_CSV_COLUMNS as readonly string[]).includes(column) &&
      !headers.includes(column),
  );
  if (missing.length > 0) {
    return {
      rows: [],
      errors: [
        `Missing column(s): ${missing.join(", ")}. Start from the template.`,
      ],
    };
  }

  const rows: AssetImportRow[] = [];
  const errors: string[] = [];

  table.slice(1).forEach((cells, i) => {
    const line = i + 2;
    if (cells.every((cell) => cell.trim() === "")) return;
    const get = (name: string) => {
      const at = headers.indexOf(name);
      return at === -1 ? "" : (cells[at] ?? "").trim();
    };

    try {
      const kind = enumOrDefault(
        ASSET_KINDS,
        get("kind"),
        "Kind",
        "serialized" as AssetKind,
      );
      const status = enumOrDefault(
        ASSET_STATUSES,
        get("status"),
        "Status",
        "available" as AssetStatus,
      );
      const condition = enumOrDefault(
        CONDITIONS,
        get("condition"),
        "Condition",
        "good" as Condition,
      );
      const ownership = enumOrDefault(
        OWNERSHIPS,
        get("ownership"),
        "Ownership",
        "owned" as Ownership,
      );

      const purchaseDate = optionalDate(
        get("purchase_date"),
        "Purchase date",
      );
      const warrantyUntil = optionalDate(
        get("warranty_until"),
        "Warranty until",
      );
      const purchaseCost = optionalNumber(
        get("purchase_cost"),
        "Purchase cost",
      );
      const quantity = optionalInteger(get("quantity"), "Quantity") ?? 1;
      const minStock = optionalInteger(get("min_stock"), "Min stock") ?? 0;

      const tag = get("asset_tag");
      if (tag && !TAG_RE.test(tag)) {
        throw new Error(
          `Asset tag "${tag}" must be 1-26 plain ASCII characters so a label can print it.`,
        );
      }

      const isBulk = kind === "bulk";
      rows.push({
        row: line,
        asset_tag: tag,
        kind,
        name: get("name"),
        category: get("category"),
        model: get("model"),
        make: get("make"),
        serial_number: get("serial_number"),
        quantity: isBulk ? quantity : 1,
        min_stock: isBulk ? minStock : 0,
        status,
        condition,
        ownership,
        location: get("location"),
        parent_kit: get("parent_kit"),
        purchase_date: purchaseDate,
        purchase_cost: purchaseCost,
        vendor: get("vendor"),
        invoice_no: get("invoice_no"),
        case_number: get("case_number"),
        warranty_until: warrantyUntil,
        notes: get("notes"),
        barcode: get("barcode"),
        supplier_serial: get("supplier_serial"),
      });
    } catch (e) {
      errors.push(`row ${line}: ${(e as Error).message}`);
    }
  });

  return { rows, errors };
}
