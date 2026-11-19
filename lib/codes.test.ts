import { describe, it, expect } from "vitest";
import { codePrefix } from "./codes";

const nodes = [
  { id: "a", parent_id: null, code: "AUD" },
  { id: "m", parent_id: "a", code: "mic" },
  { id: "h", parent_id: "m", code: null },
  { id: "v", parent_id: null, code: "VID" },
  { id: "loop", parent_id: "loop2", code: "X" },
  { id: "loop2", parent_id: "loop", code: "Y" },
];

describe("codePrefix", () => {
  it("joins root-to-parent codes with the model code", () => {
    expect(codePrefix(nodes, "m", "sm58")).toBe("AUD-MIC-SM58");
  });

  it("works when the category is the root", () => {
    expect(codePrefix(nodes, "v", "lbb08")).toBe("VID-LBB08");
  });

  it("returns null when an ancestor on the path has no code", () => {
    expect(codePrefix(nodes, "h", "sm58")).toBe(null);
  });

  it("returns null without a model code", () => {
    expect(codePrefix(nodes, "v", "")).toBe(null);
  });

  it("returns null for an unknown category", () => {
    expect(codePrefix(nodes, "missing", "sm58")).toBe(null);
  });

  it("returns null when the prefix would exceed 20 characters", () => {
    expect(codePrefix(nodes, "m", "abcdefghijklmnop")).toBe(null);
  });

  it("does not loop forever on a parent cycle", () => {
    expect(codePrefix(nodes, "loop", "sm58")).toBe(null);
  });
});
