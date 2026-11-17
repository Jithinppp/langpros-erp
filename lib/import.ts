// Pure CSV-row parsing/validation for asset import. No DB access here, so it
// is unit-testable; the server action maps the typed rows onto Supabase.

import { parseCsv } from "./csv";
import {
  ASSET_KINDS,
  ASSET_STATUSES,
  CONDITIONS,
  OWNERSHIPS,
  type AssetKind,
  type AssetStatus,
  type Condition,
  type Ownership,
} from "./types";

export const MAX_ROWS = 5000;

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
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw))) {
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

export function parseAssetCsv(text: string): {
  rows: AssetImportRow[];
  errors: string[];
} {
  const table = parseCsv(text);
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

  const rows: AssetImportRow[] = [];
  const errors: string[] = [];

  table.slice(1).forEach((cells, i) => {
    const line = i + 2;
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
      const quantity = optionalNumber(get("quantity"), "Quantity") ?? 1;
      const minStock = optionalNumber(get("min_stock"), "Min stock") ?? 0;

      const isBulk = kind === "bulk";
      rows.push({
        row: line,
        asset_tag: isBulk ? "" : get("asset_tag"),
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
      });
    } catch (e) {
      errors.push(`row ${line}: ${(e as Error).message}`);
    }
  });

  return { rows, errors };
}
