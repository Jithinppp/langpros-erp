import { describe, it, expect } from "vitest";
import { assetFiltersHref } from "./asset-filters";

const all = {
  q: "xlr",
  kind: "bulk" as const,
  status: "available" as const,
  low: false,
  location: "wh",
};

describe("assetFiltersHref", () => {
  it("returns the bare page when nothing filters", () => {
    expect(assetFiltersHref({ low: false })).toBe("/inv/assets");
  });

  it("keeps every filter when one changes", () => {
    expect(assetFiltersHref(all)).toBe(
      "/inv/assets?q=xlr&kind=bulk&status=available&location=wh",
    );
  });

  it("writes low as 1 and encodes the search", () => {
    expect(assetFiltersHref({ q: "a b", low: true })).toBe(
      "/inv/assets?q=a+b&low=1",
    );
  });
});
