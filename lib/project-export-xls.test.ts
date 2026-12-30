import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { renderProjectXlsx } from "./project-export-xls";
import type { ProjectExportData } from "./project-export";

const data: ProjectExportData = {
  jobId: "PRJ-2026-00042",
  eventName: "Annual Show",
  status: "on_site",
  generatedOn: "19/12/2026",
  details: [
    { label: "Client", value: "Acme" },
    { label: "Address", value: "12 MG Road, Kochi", wide: true },
  ],
  equipment: [
    {
      type: "Serialized",
      item: "Bosch iDesk",
      tag: "TAG-100, TAG-102",
      qty: 2,
      vendor: "",
    },
    { type: "Bulk", item: "XLR Cables", tag: "BULK-9", qty: 25, vendor: "" },
  ],
};

function unescapeXml(value: string) {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

function readCells(buffer: Buffer): Map<string, string | number> {
  const files = unzipSync(new Uint8Array(buffer));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  const cells = new Map<string, string | number>();
  const pattern = /<c r="([A-Z]+\d+)"[^>]*>(?:<is><t[^>]*>([\s\S]*?)<\/t><\/is>|<v>([\s\S]*?)<\/v>)<\/c>/g;
  for (const match of sheet.matchAll(pattern)) {
    cells.set(
      match[1],
      match[3] !== undefined ? Number(match[3]) : unescapeXml(match[2] ?? ""),
    );
  }
  return cells;
}

describe("renderProjectXlsx", () => {
  it("returns an XLSX (zip) buffer for a populated project", async () => {
    const buffer = await renderProjectXlsx(data);
    expect(buffer.subarray(0, 2).toString()).toBe("PK");
    expect(buffer.length).toBeGreaterThan(1000);
  });

  it("returns an XLSX buffer for a project with no equipment", async () => {
    const buffer = await renderProjectXlsx({ ...data, equipment: [] });
    expect(buffer.subarray(0, 2).toString()).toBe("PK");
  });

  it("writes details and equipment together on one sheet", async () => {
    const cells = readCells(await renderProjectXlsx(data));
    expect(cells.get("A1")).toBe("Job number");
    expect(cells.get("B1")).toBe("PRJ-2026-00042");
    expect(cells.get("A3")).toBe("Address");
    expect(cells.get("B3")).toBe("12 MG Road, Kochi");
    expect(cells.get("A5")).toBe("Equipment (2)");
    expect(["A6", "B6", "C6", "D6", "E6"].map((ref) => cells.get(ref))).toEqual([
      "Type",
      "Item",
      "Tag",
      "Qty",
      "Vendor",
    ]);
    expect(cells.get("A7")).toBe("Serialized");
    expect(cells.get("B7")).toBe("Bosch iDesk");
    expect(cells.get("C7")).toBe("TAG-100, TAG-102");
    expect(cells.get("D7")).toBe(2);
    expect(cells.get("A8")).toBe("Bulk");
    expect(cells.get("D8")).toBe(25);
  });

  it("notes an empty equipment list under the header", async () => {
    const cells = readCells(await renderProjectXlsx({ ...data, equipment: [] }));
    expect(cells.get("A5")).toBe("Equipment (0)");
    expect(cells.get("A6")).toBe("Type");
    expect(cells.get("A7")).toBe("No equipment on this project yet.");
  });
});
