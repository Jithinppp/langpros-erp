import { describe, expect, it } from "vitest";
import { suggestCategoryCodes } from "./category-code";

describe("suggestCategoryCodes", () => {
  it("uses the first three letters of a single word", () => {
    expect(suggestCategoryCodes("Audio", [])).toEqual(["AUD", "AUD2", "AUD3"]);
  });

  it("skips codes that are already used", () => {
    expect(suggestCategoryCodes("Audio", ["AUD"])).toEqual([
      "AUD2",
      "AUD3",
      "AUD4",
    ]);
  });

  it("ignores case when checking what is used", () => {
    expect(suggestCategoryCodes("audio", ["aud"]) [0]).toBe("AUD2");
  });

  it("uses initials for several words", () => {
    expect(suggestCategoryCodes("Health & Safety", [])[0]).toBe("HS");
  });

  it("returns nothing for an empty name", () => {
    expect(suggestCategoryCodes("   ", [])).toEqual([]);
  });
});
