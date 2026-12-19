import { Workbook } from "exceljs";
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

async function readBack(input: ProjectExportData) {
  const workbook = new Workbook();
  const buffer = await renderProjectXlsx(input);
  await workbook.xlsx.load(
    buffer as unknown as Parameters<typeof workbook.xlsx.load>[0],
  );
  return workbook;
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
    const workbook = await readBack(data);
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(["Project"]);
    const sheet = workbook.getWorksheet("Project")!;
    expect(sheet.getCell("A1").value).toBe("Job number");
    expect(sheet.getCell("B1").value).toBe("PRJ-2026-00042");
    expect(sheet.getCell("A3").value).toBe("Address");
    expect(sheet.getCell("B3").value).toBe("12 MG Road, Kochi");

    expect(sheet.getCell("A5").value).toBe("Equipment (2)");
    expect(sheet.getRow(6).values).toEqual([
      undefined,
      "Type",
      "Item",
      "Tag",
      "Qty",
      "Vendor",
    ]);
    expect(sheet.getCell("A7").value).toBe("Serialized");
    expect(sheet.getCell("B7").value).toBe("Bosch iDesk");
    expect(sheet.getCell("C7").value).toBe("TAG-100, TAG-102");
    expect(sheet.getCell("D7").value).toBe(2);
    expect(sheet.getCell("A8").value).toBe("Bulk");
    expect(sheet.getCell("D8").value).toBe(25);
  });

  it("notes an empty equipment list under the header", async () => {
    const workbook = await readBack({ ...data, equipment: [] });
    const sheet = workbook.getWorksheet("Project")!;
    expect(sheet.getCell("A5").value).toBe("Equipment (0)");
    expect(sheet.getCell("A6").value).toBe("Type");
    expect(sheet.getCell("A7").value).toBe(
      "No equipment on this project yet.",
    );
  });
});
