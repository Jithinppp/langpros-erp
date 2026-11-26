import { describe, it, expect } from "vitest";
import { isLowStock } from "./stock";

const bulk = (quantity: number, min_stock: number) =>
  ({ kind: "bulk" as const, quantity, min_stock });

describe("isLowStock", () => {
  it("counts a bulk line at or under its minimum", () => {
    expect(isLowStock(bulk(2, 3))).toBe(true);
    expect(isLowStock(bulk(3, 3))).toBe(true);
  });

  it("ignores full lines, unset minimums, and serialized gear", () => {
    expect(isLowStock(bulk(4, 3))).toBe(false);
    expect(isLowStock(bulk(0, 0))).toBe(false);
    expect(
      isLowStock({ kind: "serialized", quantity: 1, min_stock: 5 }),
    ).toBe(false);
  });
});
