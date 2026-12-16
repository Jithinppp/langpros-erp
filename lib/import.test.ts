import { describe, it, expect } from "vitest";
import { bulkKey, findModelForImport, parseAssetCsv } from "./import";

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

  it("rejects a file missing template columns instead of blanking fields", () => {
    const { rows, errors } = parseAssetCsv("asset_tag,status\nA1,retired\n");
    expect(rows).toEqual([]);
    expect(errors[0]).toMatch(/missing column/i);
  });

  it("ignores # note lines such as the template header notes", () => {
    const text =
      "# Dates must be yyyy-mm-dd. Delete the EXAMPLE row.\n" +
      csv({
        asset_tag: "A1",
        kind: "serialized",
        category: "Audio",
        model: "M",
        serial_number: "S1",
      });
    const { rows, errors } = parseAssetCsv(text);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("available");
  });

  it("skips blank lines instead of reporting them as bad rows", () => {
    const text =
      csv({ asset_tag: "A1", kind: "serialized", category: "Audio", model: "M" }) +
      "\n\n";
    const { rows, errors } = parseAssetCsv(text);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(1);
  });

  it("rejects an impossible calendar date", () => {
    const text = csv({
      asset_tag: "A1",
      kind: "serialized",
      category: "Audio",
      model: "M",
      purchase_date: "2024-02-31",
    });
    const { errors } = parseAssetCsv(text);
    expect(errors[0]).toMatch(/date/i);
  });

  it("rejects a fractional quantity", () => {
    const text = csv({
      kind: "bulk",
      category: "Audio",
      model: "XLR",
      quantity: "2.5",
    });
    const { errors } = parseAssetCsv(text);
    expect(errors[0]).toMatch(/whole number/i);
  });

  it("rejects a tag a label cannot print", () => {
    const text = csv({
      asset_tag: "BOSCH-RECEIVER-0000000000123",
      kind: "serialized",
      category: "Audio",
      model: "M",
    });
    const { errors } = parseAssetCsv(text);
    expect(errors[0]).toMatch(/asset tag/i);
  });

  it("keeps a provided tag on a bulk row", () => {
    const text = csv({
      asset_tag: "CAB-1",
      kind: "bulk",
      category: "Audio",
      model: "XLR",
      quantity: "10",
    });
    const { rows } = parseAssetCsv(text);
    expect(rows[0]).toMatchObject({ kind: "bulk", asset_tag: "CAB-1" });
  });
});

describe("bulkKey", () => {
  it("matches the same bulk row on re-import, and separates rows by location", () => {
    expect(bulkKey(" XLR Cables ", "m1", "l1")).toBe(
      bulkKey("xlr cables", "m1", "l1"),
    );
    expect(bulkKey("XLR Cables", "m1", "l1")).not.toBe(
      bulkKey("XLR Cables", "m1", "l2"),
    );
  });
});

describe("findModelForImport", () => {
  const cats = [
    { id: "int", parent_id: null },
    { id: "floor", parent_id: "int" },
    { id: "ir", parent_id: "int" },
    { id: "audio", parent_id: null },
    { id: "mic", parent_id: "audio" },
  ];
  const models = [
    { id: "m-floor", name: "Radiator stand", category_id: "floor" },
    { id: "m-int", name: "Radiator stand", category_id: "int" },
    { id: "m-mic", name: "Radiator stand", category_id: "mic" },
  ];

  it("reuses a model filed in the category itself", () => {
    expect(findModelForImport(models, cats, "floor", "Radiator stand")).toBe(
      "m-floor",
    );
  });

  it("reuses a model filed under a subcategory of the row's category", () => {
    expect(
      findModelForImport(
        [{ id: "m-floor", name: "Radiator stand", category_id: "floor" }],
        cats,
        "int",
        "Radiator stand",
      ),
    ).toBe("m-floor");
  });

  it("reuses a model filed in a parent of the row's category", () => {
    expect(
      findModelForImport(
        [{ id: "m-int", name: "Radiator stand", category_id: "int" }],
        cats,
        "ir",
        "Radiator stand",
      ),
    ).toBe("m-int");
  });

  it("ignores a same-named model in another branch", () => {
    expect(
      findModelForImport(
        [{ id: "m-mic", name: "Radiator stand", category_id: "mic" }],
        cats,
        "ir",
        "Radiator stand",
      ),
    ).toBeNull();
  });

  it("matches the name case- and space-insensitively", () => {
    expect(findModelForImport(models, cats, "floor", "  radiator STAND ")).toBe(
      "m-floor",
    );
  });
});
