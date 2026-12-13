import { describe, expect, it } from "vitest";
import { subrentLimitError } from "./subrent";

describe("subrentLimitError", () => {
  it("accepts a quantity inside the rented amount", () => {
    expect(subrentLimitError(2, 3)).toBeNull();
    expect(subrentLimitError(3, 3)).toBeNull();
  });

  it("rejects more than was rented in", () => {
    expect(subrentLimitError(4, 3)).toBe(
      "Only 3 of this sub-rented item were rented in.",
    );
  });

  it("uses singular wording for one", () => {
    expect(subrentLimitError(2, 1)).toBe(
      "Only 1 of this sub-rented item was rented in.",
    );
  });

  it("rejects any quantity when none is available", () => {
    expect(subrentLimitError(1, 0)).toBe(
      "Only 0 of this sub-rented item were rented in.",
    );
  });
});
