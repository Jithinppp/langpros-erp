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
});
