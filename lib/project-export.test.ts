import { describe, expect, it } from "vitest";
import {
  buildEquipmentRows,
  buildProjectDetails,
  exportFilename,
  type ExportLine,
  type ExportProject,
} from "./project-export";

const project: ExportProject = {
  job_id: "PRJ-2026-00042",
  status: "on_site",
  event_name: "Annual Show",
  event_start_date: "2026-12-20T18:00",
  event_end_date: "2026-12-21T23:00",
  load_in_date: "2026-12-19T08:00",
  load_out_date: null,
  hall_name: "Hall A",
  address: "12 MG Road",
  city: "Kochi",
  notes: "Dock access from rear",
  clients: { name: "Acme" },
  project_types: { name: "AV" },
  venues: { name: "Grand" },
};

const serialized = (
  id: string,
  tag: string,
  modelId: string | null,
  name = "iDesk",
): ExportLine => ({
  quantity: 1,
  subrent: false,
  asset_id: id,
  model_id: null,
  assets: {
    asset_tag: tag,
    name,
    kind: "serialized",
    model_id: modelId,
    models: modelId ? { name, make: "Bosch" } : null,
  },
  models: modelId ? { name, make: "Bosch" } : null,
  suppliers: null,
});

describe("buildProjectDetails", () => {
  it("lists filled details in order and marks wide fields", () => {
    const details = buildProjectDetails(project, "Meera", ["Asha", "Ravi"]);
    expect(details.map((d) => d.label)).toEqual([
      "Client",
      "Project type",
      "Event",
      "Status",
      "Show times",
      "Load-in",
      "Venue",
      "Hall",
      "PM in charge",
      "Address",
      "Crew",
      "Notes",
    ]);
    expect(details.find((d) => d.label === "Show times")?.value).toBe(
      "20/12/2026 18:00 – 21/12/2026 23:00",
    );
    expect(details.find((d) => d.label === "Status")?.value).toBe("on site");
    expect(details.find((d) => d.label === "Address")).toEqual({
      label: "Address",
      value: "12 MG Road, Kochi",
      wide: true,
    });
    expect(details.find((d) => d.label === "Crew")).toEqual({
      label: "Crew",
      value: "Asha, Ravi",
      wide: true,
    });
  });

  it("omits empty fields and never prints null or undefined", () => {
    const empty: ExportProject = {
      ...project,
      event_name: null,
      event_start_date: null,
      event_end_date: null,
      load_in_date: null,
      hall_name: null,
      address: null,
      city: null,
      notes: null,
      clients: null,
      project_types: null,
      venues: null,
    };
    const details = buildProjectDetails(empty, null, []);
    expect(details.map((d) => d.label)).toEqual(["Status"]);
    for (const d of details) {
      expect(d.value).not.toMatch(/null|undefined/);
      expect(d.value.length).toBeGreaterThan(0);
    }
  });

  it("formats a single show date when the other is missing", () => {
    const oneDate = { ...project, event_end_date: null };
    const showTimes = buildProjectDetails(oneDate, null, []).find(
      (d) => d.label === "Show times",
    );
    expect(showTimes?.value).toBe("20/12/2026 18:00");
  });
});

describe("buildEquipmentRows", () => {
  it("groups same-model serialized lines sorted by tag and keeps every other line", () => {
    const lines: ExportLine[] = [
      serialized("a1", "TAG-102", "m1"),
      {
        quantity: 1,
        subrent: false,
        asset_id: "k1",
        model_id: null,
        assets: {
          asset_tag: "KIT-1",
          name: "Audio Kit",
          kind: "kit",
          model_id: null,
          models: null,
        },
        models: null,
        suppliers: null,
      },
      {
        quantity: 25,
        subrent: false,
        asset_id: "b1",
        model_id: null,
        assets: {
          asset_tag: "BULK-9",
          name: "XLR Cables",
          kind: "bulk",
          model_id: null,
          models: null,
        },
        models: null,
        suppliers: null,
      },
      {
        quantity: 4,
        subrent: false,
        asset_id: null,
        model_id: "m9",
        assets: null,
        models: { name: "SM58", make: "Shure" },
        suppliers: null,
      },
      {
        quantity: 2,
        subrent: true,
        asset_id: "s1",
        model_id: null,
        assets: {
          asset_tag: "TAG-555",
          name: "EW",
          kind: "serialized",
          model_id: "m5",
          models: { name: "EW", make: "Sennheiser" },
        },
        models: { name: "EW", make: "Sennheiser" },
        suppliers: { name: "RentCo" },
      },
      serialized("a2", "TAG-100", "m1"),
      serialized("a3", "TAG-7", null, "Mystery Box"),
    ];
    expect(buildEquipmentRows(lines)).toEqual([
      { type: "Kit", item: "Audio Kit", tag: "KIT-1", qty: 1, vendor: "" },
      {
        type: "Serialized",
        item: "Bosch iDesk",
        tag: "TAG-100, TAG-102",
        qty: 2,
        vendor: "",
      },
      { type: "Serialized", item: "Mystery Box", tag: "TAG-7", qty: 1, vendor: "" },
      { type: "Bulk", item: "XLR Cables", tag: "BULK-9", qty: 25, vendor: "" },
      { type: "Numbered", item: "Shure SM58", tag: "", qty: 4, vendor: "" },
      { type: "Sub-rent", item: "Sennheiser EW", tag: "", qty: 2, vendor: "RentCo" },
    ]);
  });

  it("returns an empty list for an empty project", () => {
    expect(buildEquipmentRows([])).toEqual([]);
  });

  it("names a sub-rent line from its asset when no line model is attached", () => {
    const rows = buildEquipmentRows([
      {
        quantity: 3,
        subrent: true,
        asset_id: "s2",
        model_id: null,
        assets: {
          asset_tag: "TAG-900",
          name: "Backup unit",
          kind: "serialized",
          model_id: "m7",
          models: { name: "QLXD", make: "Shure" },
        },
        models: null,
        suppliers: { name: "RentCo" },
      },
    ]);
    expect(rows).toEqual([
      {
        type: "Sub-rent",
        item: "Shure QLXD",
        tag: "",
        qty: 3,
        vendor: "RentCo",
      },
    ]);
  });
});

describe("exportFilename", () => {
  it("slugs the event name after the job id", () => {
    expect(
      exportFilename("PRJ-2026-00042", "Acme & Co. / Annual Show", "pdf"),
    ).toBe("PRJ-2026-00042-acme-co-annual-show.pdf");
  });

  it("falls back to the job id and sanitises it", () => {
    expect(exportFilename("PRJ-2026-00042", null, "xlsx")).toBe(
      "PRJ-2026-00042.xlsx",
    );
    expect(exportFilename("PRJ 1/2", "!!!", "pdf")).toBe("PRJ-1-2.pdf");
  });
});
