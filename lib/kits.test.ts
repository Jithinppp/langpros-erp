import { describe, it, expect } from "vitest";
import { kitFamily, wouldCreateCycle } from "./kits";

function mapOf(entries: [string, string | null][]) {
  return new Map<string, string | null>(entries);
}

describe("wouldCreateCycle", () => {
  it("detects adding a kit inside its own descendant", () => {
    // kit1 -> kit2 (kit2 is inside kit1)
    const parentOf = mapOf([
      ["kit2", "kit1"],
      ["kit1", null],
    ]);
    expect(wouldCreateCycle("kit2", "kit1", parentOf)).toBe(true);
  });

  it("allows adding an unrelated item", () => {
    const parentOf = mapOf([
      ["kit1", null],
      ["item", null],
    ]);
    expect(wouldCreateCycle("kit1", "item", parentOf)).toBe(false);
  });

  it("detects self-nesting", () => {
    const parentOf = mapOf([["kit1", null]]);
    expect(wouldCreateCycle("kit1", "kit1", parentOf)).toBe(true);
  });

  it("detects a cycle two levels deep", () => {
    // kit1 -> kit2 -> kit3; adding kit1 under kit3 would cycle
    const parentOf = mapOf([
      ["kit2", "kit1"],
      ["kit3", "kit2"],
      ["kit1", null],
    ]);
    expect(wouldCreateCycle("kit3", "kit1", parentOf)).toBe(true);
  });
});

describe("kitFamily", () => {
  const rows = [
    { id: "outer", parent_kit_id: null },
    { id: "inner", parent_kit_id: "outer" },
    { id: "mic", parent_kit_id: "inner" },
    { id: "loose", parent_kit_id: null },
  ];

  it("walks every ancestor and descendant, not just one level", () => {
    expect([...kitFamily("inner", rows)].sort()).toEqual([
      "inner",
      "mic",
      "outer",
    ]);
  });

  it("includes nested children when booking the top kit", () => {
    expect([...kitFamily("outer", rows)].sort()).toEqual([
      "inner",
      "mic",
      "outer",
    ]);
  });

  it("leaves unrelated stock out", () => {
    expect(kitFamily("loose", rows)).toEqual(new Set(["loose"]));
  });
});
