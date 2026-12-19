import { describe, expect, it } from "vitest";
import { renderProjectPdf } from "./project-export-pdf";
import type { ProjectExportData } from "./project-export";

const data: ProjectExportData = {
  jobId: "PRJ-2026-00042",
  eventName: "Annual Show",
  status: "on_site",
  generatedOn: "19/12/2026",
  details: [
    { label: "Client", value: "Acme" },
    { label: "Show times", value: "20/12/2026 18:00 – 21/12/2026 23:00" },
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
    { type: "Sub-rent", item: "Sennheiser EW", tag: "", qty: 2, vendor: "RentCo" },
  ],
};

describe("renderProjectPdf", () => {
  it("returns a PDF buffer for a populated project", async () => {
    const buffer = await renderProjectPdf(data);
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    expect(buffer.length).toBeGreaterThan(1000);
  });

  it("returns a PDF buffer for a project with no equipment", async () => {
    const buffer = await renderProjectPdf({ ...data, equipment: [] });
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
  });
});
