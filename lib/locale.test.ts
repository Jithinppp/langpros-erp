import { describe, it, expect } from "vitest";
import { formatMoney } from "./locale";

describe("formatMoney", () => {
  it("shows a dash for missing values", () => {
    expect(formatMoney(null)).toBe("—");
    expect(formatMoney(undefined)).toBe("—");
  });

  it("formats with two decimals in the configured currency", () => {
    expect(formatMoney(12.5)).toContain("12.50");
  });
});
