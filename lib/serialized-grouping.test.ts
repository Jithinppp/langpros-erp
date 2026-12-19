import { describe, expect, it } from "vitest";
import {
  groupGearLines,
  groupSerializedAssets,
  serializedPartialError,
} from "./serialized-grouping";

const line = (id: string, asset_id: string | null, subrent: boolean, kind: string, model_id: string | null, asset_tag: string | null) => ({
  id, asset_id, subrent,
  assets: kind
    ? { kind, model_id, asset_tag, name: kind === "bulk" ? "Cables" : "iDesk", models: { name: kind === "bulk" ? "Cables" : "iDesk", make: "Bosch" } }
    : null,
});

describe("groupGearLines", () => {
  it("folds same-model serialized lines into one tag-sorted group and leaves the rest alone", () => {
    const lines = [
      line("l1", "a1", false, "serialized", "m1", "TAG-102"),
      line("l2", "a2", false, "kit", "m1", "TAG-9"),
      line("l3", "a3", false, "serialized", "m1", "TAG-100"),
      line("l4", "a4", false, "bulk", null, "TAG-1"),
    ];
    const items = groupGearLines(lines, new Set(["a1"]), new Set(["a3"]));
    expect(items).toHaveLength(3);
    expect(items[0].kind).toBe("group");
    if (items[0].kind !== "group") throw new Error("expected a group");
    const g = items[0].group;
    expect(g.modelId).toBe("m1");
    expect(g.label).toBe("iDesk");
    expect(g.lines.map((l) => l.assets?.asset_tag)).toEqual(["TAG-100", "TAG-102"]);
    expect(g.out).toBe(1);
    expect(g.back).toBe(1);
    expect(items[1]).toEqual({ kind: "line", line: lines[1] });
    expect(items[2]).toEqual({ kind: "line", line: lines[3] });
  });

  it("keeps subrent and model-less serialized as singles", () => {
    const lines = [
      line("l1", "a1", true, "serialized", "m1", "TAG-1"),
      line("l2", "a2", false, "serialized", null, "TAG-2"),
    ];
    expect(groupGearLines(lines, new Set(), new Set()).map((i) => i.kind)).toEqual(["line", "line"]);
  });
});

describe("groupSerializedAssets", () => {
  it("folds serialized assets into one model row with an available count", () => {
    const assets = [
      { kind: "serialized", model_id: "m1", status: "available", name: "iDesk", models: { name: "iDesk", make: "Bosch", weight_kg: 4.5, dimensions: "120×60", day_rate: 25, replacement_cost: 900 } },
      { kind: "serialized", model_id: "m1", status: "checked_out", name: "iDesk", models: { name: "iDesk", make: "Bosch", weight_kg: 4.5, dimensions: "120×60", day_rate: 25, replacement_cost: 900 } },
      { kind: "serialized", model_id: "m1", status: "available", name: "iDesk", models: { name: "iDesk", make: "Bosch", weight_kg: 4.5, dimensions: "120×60", day_rate: 25, replacement_cost: 900 } },
    ];
    const items = groupSerializedAssets(assets);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "model", row: { modelId: "m1", label: "iDesk", make: "Bosch", available: 2, weight_kg: 4.5, dimensions: "120×60", day_rate: 25, replacement_cost: 900 } });
  });

  it("does not count assets already on the project as available", () => {
    const assets = [
      { id: "a1", kind: "serialized", model_id: "m1", status: "available", name: "iDesk", models: { name: "iDesk", make: "Bosch" } },
      { id: "a2", kind: "serialized", model_id: "m1", status: "available", name: "iDesk", models: { name: "iDesk", make: "Bosch" } },
    ];
    const items = groupSerializedAssets(assets, new Set(["a1"]));
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "model", row: { modelId: "m1", available: 1 } });
  });

  it("keeps the model row at zero when every unit is owned or claimed", () => {
    const assets = [
      { id: "a1", kind: "serialized", model_id: "m1", status: "available", name: "iDesk", models: { name: "iDesk", make: "Bosch" } },
      { id: "a2", kind: "serialized", model_id: "m1", status: "available", name: "iDesk", models: { name: "iDesk", make: "Bosch" } },
    ];
    const items = groupSerializedAssets(assets, new Set(["a1", "a2"]));
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "model", row: { modelId: "m1", available: 0 } });
  });

  it("keeps model-less serialized and non-serialized as singles", () => {
    const assets = [
      { kind: "serialized", model_id: null, status: "available", name: "One-off", models: null },
      { kind: "bulk", model_id: "m2", status: "available", name: "Cables", models: { name: "Cables", make: null } },
    ];
    expect(groupSerializedAssets(assets).map((i) => i.kind)).toEqual(["single", "single"]);
  });
});

describe("serializedPartialError", () => {
  it("names a default reason instead of 'null' when candidates run out", () => {
    expect(serializedPartialError(10, 30, null)).toBe(
      "10 of 30 added — No more available units of that model.",
    );
  });

  it("passes through a real first error", () => {
    expect(serializedPartialError(10, 30, "Already on JOB-456")).toBe(
      "10 of 30 added — Already on JOB-456",
    );
  });

  it("is undefined when everything requested was added", () => {
    expect(serializedPartialError(30, 30, null)).toBeUndefined();
  });
});
