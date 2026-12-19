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

  it("writes the project details and equipment rows that read back", async () => {
    const workbook = await readBack(data);
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
      "Project",
      "Equipment",
    ]);
    const project = workbook.getWorksheet("Project")!;
    expect(project.getCell("A1").value).toBe("Job number");
    expect(project.getCell("B1").value).toBe("PRJ-2026-00042");
    expect(project.getCell("A3").value).toBe("Address");
    expect(project.getCell("B3").value).toBe("12 MG Road, Kochi");

    const equipment = workbook.getWorksheet("Equipment")!;
    expect(equipment.getRow(1).values).toEqual([
      undefined,
      "Type",
      "Item",
      "Tag",
      "Qty",
      "Vendor",
    ]);
    expect(equipment.getCell("A2").value).toBe("Serialized");
    expect(equipment.getCell("B2").value).toBe("Bosch iDesk");
    expect(equipment.getCell("C2").value).toBe("TAG-100, TAG-102");
    expect(equipment.getCell("D2").value).toBe(2);
    expect(equipment.getCell("A3").value).toBe("Bulk");
    expect(equipment.getCell("D3").value).toBe(25);
  });

  it("notes an empty equipment sheet", async () => {
    const workbook = await readBack({ ...data, equipment: [] });
    const equipment = workbook.getWorksheet("Equipment")!;
    expect(equipment.getCell("A2").value).toBe(
      "No equipment on this project yet.",
    );
  });
});
