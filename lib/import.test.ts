import { describe, it, expect } from "vitest";
import { parseAssetCsv } from "./import";

const COLS = [
  "asset_tag",
  "kind",
  "name",
  "category",
  "model",
  "make",
  "serial_number",
  "quantity",
  "min_stock",
  "status",
  "condition",
  "ownership",
  "location",
  "parent_kit",
  "purchase_date",
  "purchase_cost",
  "vendor",
  "invoice_no",
  "case_number",
  "warranty_until",
  "notes",
];

function csv(...rows: Record<string, string>[]): string {
  const lines = rows.map((r) => COLS.map((c) => r[c] ?? "").join(","));
  return [COLS.join(","), ...lines].join("\n") + "\n";
}

describe("parseAssetCsv", () => {
  it("parses a good serialized row with defaults", () => {
    const text = csv({
      asset_tag: "AUD-00001",
      kind: "serialized",
      name: "Mic 1",
      category: "Audio",
      model: "ULXD2",
      make: "Shure",
      serial_number: "SN1",
      location: "Cabin 2",
    });
    const { rows, errors } = parseAssetCsv(text);
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({
      row: 2,
      asset_tag: "AUD-00001",
      kind: "serialized",
      quantity: 1,
      min_stock: 0,
      condition: "good",
      ownership: "owned",
    });
  });

  it("reports a bad enum on one row but keeps the valid rows", () => {
    const text = csv(
      { asset_tag: "A1", kind: "serialized", category: "Audio", model: "M", serial_number: "S1" },
      { asset_tag: "A2", kind: "serialized", category: "Audio", model: "M", serial_number: "S2", condition: "bogus" },
    );
    const { rows, errors } = parseAssetCsv(text);
    expect(rows).toHaveLength(1);
    expect(errors[0]).toMatch(/^row 3:/);
  });

  it("rejects bad dates and numbers", () => {
    const text = csv({
      asset_tag: "A1",
      kind: "serialized",
      category: "Audio",
      model: "M",
      serial_number: "S1",
      purchase_date: "2024-13-40",
      purchase_cost: "no",
    });
    const { errors } = parseAssetCsv(text);
    expect(errors.some((e) => /date/i.test(e))).toBe(true);
  });

  it("parses a bulk row", () => {
    const text = csv({
      kind: "bulk",
      name: "Cables",
      category: "Audio",
      model: "XLR",
      make: "Neutrik",
      quantity: "25",
      min_stock: "5",
      location: "Cabin 2",
    });
    const { rows } = parseAssetCsv(text);
    expect(rows[0]).toMatchObject({
      kind: "bulk",
      quantity: 25,
      min_stock: 5,
      asset_tag: "",
    });
  });
});
