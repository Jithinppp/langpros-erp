import { describe, it, expect } from "vitest";
import { purchaseChoice, purchaseLine } from "./purchases";

describe("purchaseChoice", () => {
  it("records nothing when the block is blank", () => {
    expect(
      purchaseChoice({
        existing: null,
        supplier_id: null,
        invoice_no: null,
        purchase_date: null,
        total_cost: null,
      }),
    ).toEqual({ kind: "none" });
  });

  it("links to the picked purchase and ignores the new fields", () => {
    expect(
      purchaseChoice({
        existing: "p1",
        supplier_id: "s1",
        invoice_no: "INV-1",
        purchase_date: "2026-03-12",
        total_cost: 10,
      }),
    ).toEqual({ kind: "existing", id: "p1" });
  });

  it("records a new purchase when any field is filled", () => {
    expect(
      purchaseChoice({
        existing: null,
        supplier_id: "s1",
        invoice_no: null,
        purchase_date: null,
        total_cost: null,
      }),
    ).toEqual({
      kind: "new",
      supplier_id: "s1",
      invoice_no: null,
      purchase_date: null,
      total_cost: null,
    });
    expect(
      purchaseChoice({
        existing: null,
        supplier_id: null,
        invoice_no: "INV-1",
        purchase_date: null,
        total_cost: 12.5,
      }),
    ).toEqual({
      kind: "new",
      supplier_id: null,
      invoice_no: "INV-1",
      purchase_date: null,
      total_cost: 12.5,
    });
  });
});

describe("purchaseLine", () => {
  it("joins invoice, vendor and date", () => {
    expect(
      purchaseLine({
        invoice_no: "INV-1",
        supplier_name: "Bosch",
        purchase_date: "2026-03-12",
      }),
    ).toBe("INV-1 · Bosch · 12/03/2026");
  });

  it("drops the parts that are missing, with no stray separator", () => {
    expect(
      purchaseLine({
        invoice_no: null,
        supplier_name: "Bosch",
        purchase_date: null,
      }),
    ).toBe("Bosch");
    expect(
      purchaseLine({
        invoice_no: "INV-1",
        supplier_name: null,
        purchase_date: null,
      }),
    ).toBe("INV-1");
    expect(
      purchaseLine({
        invoice_no: null,
        supplier_name: null,
        purchase_date: null,
      }),
    ).toBe("Purchase");
  });
});
