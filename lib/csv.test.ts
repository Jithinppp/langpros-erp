import { describe, it, expect } from "vitest";
import { parseCsv, toCsv, CSV_COLUMNS } from "./csv";

describe("parseCsv", () => {
  it("parses simple rows and strips a trailing blank line", () => {
    expect(parseCsv("a,b\n1,2\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("treats a quote inside an unquoted field as a literal, not a quote", () => {
    expect(parseCsv('asset_tag,notes\nA1,12" speaker\nB2,ok\n')).toEqual([
      ["asset_tag", "notes"],
      ["A1", '12" speaker'],
      ["B2", "ok"],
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

  it("neutralises cells a spreadsheet would run as a formula", () => {
    expect(toCsv([["=1+1"]])).toBe("'=1+1\r\n");
    expect(toCsv([["+SUM(A1)"]])).toBe("'+SUM(A1)\r\n");
    expect(toCsv([["@cmd"]])).toBe("'@cmd\r\n");
    expect(toCsv([["normal"]])).toBe("normal\r\n");
  });
});
