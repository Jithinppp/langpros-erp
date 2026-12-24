import { describe, it, expect } from "vitest";
import { applyAssetFilter, assetFiltersHref } from "./asset-filters";

const all = {
  q: "xlr",
  kind: "bulk" as const,
  status: "available" as const,
  low: false,
  location: "wh",
  category: "audio",
  model: "mic1",
};

describe("assetFiltersHref", () => {
  it("returns the bare page when nothing filters", () => {
    expect(assetFiltersHref({ low: false })).toBe("/inv/assets");
  });

  it("keeps every filter when one changes", () => {
    expect(assetFiltersHref(all)).toBe(
      "/inv/assets?q=xlr&kind=bulk&status=available&location=wh&category=audio&model=mic1",
    );
  });

  it("writes low as 1 and encodes the search", () => {
    expect(assetFiltersHref({ q: "a b", low: true })).toBe(
      "/inv/assets?q=a+b&low=1",
    );
  });

  it("writes exact as 1 and keeps it with the other filters", () => {
    expect(assetFiltersHref({ q: "CCU", exact: true, low: false })).toBe(
      "/inv/assets?q=CCU&exact=1",
    );
  });
});

describe("applyAssetFilter", () => {
  it("a picked type leaves the low-stock view", () => {
    expect(applyAssetFilter({ low: true }, { kind: "bulk" })).toEqual({
      low: false,
      kind: "bulk",
    });
  });

  it("low stock drops the type, which would empty the view", () => {
    expect(
      applyAssetFilter({ low: false, kind: "bulk", status: "available" }, { low: true }),
    ).toEqual({ low: true, kind: undefined, status: "available" });
  });

  it("status and location keep the rest", () => {
    expect(
      applyAssetFilter(
        { low: true, status: "checked_out" },
        { location: "warehouse" },
      ),
    ).toEqual({ low: true, status: "checked_out", location: "warehouse" });
  });

  it("a new category drops a model from the old branch", () => {
    expect(
      applyAssetFilter(
        { low: false, category: "audio", model: "mic1" },
        { category: "video" },
      ),
    ).toEqual({ low: false, category: "video", model: undefined });
  });

  it("clearing the category keeps the model", () => {
    expect(
      applyAssetFilter(
        { low: false, category: "audio", model: "mic1" },
        { category: undefined },
      ),
    ).toEqual({ low: false, category: undefined, model: "mic1" });
  });
});
