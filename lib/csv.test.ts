import { describe, it, expect } from "vitest";
import { parseCsv, toCsv, CSV_COLUMNS } from "./csv";

describe("parseCsv", () => {
  it("parses simple rows and strips a trailing blank line", () => {
    expect(parseCsv("a,b\n1,2\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("keeps commas, newlines and escaped quotes inside quoted fields", () => {
    expect(parseCsv('x,"a,b","line1\nline2","he said ""hi"""')).toEqual([
      ["x", "a,b", "line1\nline2", 'he said "hi"'],
    ]);
  });
});

describe("toCsv", () => {
  it("escapes separators and round-trips through parseCsv", () => {
    const rows = [["x", "a,b", 'he said "hi"', "line1\nline2"]];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });

  it("exposes the documented column order", () => {
    expect(CSV_COLUMNS[0]).toBe("asset_tag");
    expect(CSV_COLUMNS).toContain("parent_kit");
  });
});
