import { describe, it, expect } from "vitest";
import { generateAssetTag, rootCategoryCode } from "./assets";

describe("generateAssetTag", () => {
  it("uppercases the code and pads the number to 5 digits", () => {
    expect(generateAssetTag("aud", 12)).toBe("AUD-00012");
  });

  it("pads single digits with four leading zeros", () => {
    expect(generateAssetTag("VID", 1)).toBe("VID-00001");
  });

  it("handles a kit code", () => {
    expect(generateAssetTag("KIT", 7)).toBe("KIT-00007");
  });

  it("does not truncate numbers larger than 5 digits", () => {
    expect(generateAssetTag("AUD", 123456)).toBe("AUD-123456");
  });
});

describe("rootCategoryCode", () => {
  const nodes = [
    { id: "a", parent_id: null, code: "AUD" },
    { id: "m", parent_id: "a", code: "MIC" },
    { id: "h", parent_id: "m", code: null },
    { id: "v", parent_id: null, code: "VID" },
  ];

  it("walks up to the root category code", () => {
    expect(rootCategoryCode(nodes, "h")).toBe("AUD");
  });

  it("returns the category's own code when it is the root", () => {
    expect(rootCategoryCode(nodes, "v")).toBe("VID");
  });

  it("returns null when no ancestor has a code", () => {
    expect(rootCategoryCode([{ id: "x", parent_id: null, code: null }], "x")).toBe(
      null,
    );
  });

  it("returns null for an unknown category id", () => {
    expect(rootCategoryCode(nodes, "missing")).toBe(null);
  });
});
