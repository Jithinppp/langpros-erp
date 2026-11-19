import { describe, it, expect } from "vitest";
import { deviceCodePrefix } from "./devices";
import { generateAssetTag } from "./assets";

describe("deviceCodePrefix", () => {
  it("joins the category and model codes", () => {
    expect(deviceCodePrefix("REC", "LBB08")).toBe("REC-LBB08");
  });

  it("uppercases and trims whatever the catalog holds", () => {
    expect(deviceCodePrefix(" rec ", "lbb08")).toBe("REC-LBB08");
  });

  it("refuses a missing code instead of producing REC--00001", () => {
    expect(deviceCodePrefix(null, "LBB08")).toBeNull();
    expect(deviceCodePrefix("REC", "")).toBeNull();
    expect(deviceCodePrefix("REC", null)).toBeNull();
  });

  it("refuses a prefix a label cannot print", () => {
    expect(deviceCodePrefix("REC", "A-VERY-LONG-MODEL-CODE")).toBeNull();
  });

  it("pads the number to five digits under the prefix", () => {
    expect(generateAssetTag("REC-LBB08", 42)).toBe("REC-LBB08-00042");
  });
});
