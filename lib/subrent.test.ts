import { describe, expect, it } from "vitest";
import { subrentLimitError } from "./subrent";

describe("subrentLimitError", () => {
  it("accepts a quantity inside what is left", () => {
    expect(subrentLimitError(1, 1)).toBeNull();
    expect(subrentLimitError(2, 3)).toBeNull();
  });

  it("rejects more than is left", () => {
    expect(subrentLimitError(2, 1)).toBe(
      "Only 1 of this sub-rented item is left to add.",
    );
    expect(subrentLimitError(4, 3)).toBe(
      "Only 3 of this sub-rented item are left to add.",
    );
  });

  it("says so when everything is already on the project", () => {
    expect(subrentLimitError(1, 0)).toBe(
      "All of this sub-rented item is already on the project.",
    );
  });
});
