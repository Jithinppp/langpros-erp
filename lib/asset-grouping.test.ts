import { describe, expect, it } from "vitest";
import {
  groupAssetsByModel,
  toAssetListItems,
  type AssetListRow,
} from "./asset-grouping";

function asset(
  id: string,
  kind: "serialized" | "bulk",
  model_id: string | null,
  asset_tag: string | null,
) {
  return {
    id,
    kind,
    model_id,
    asset_tag,
    name: id,
    models: model_id ? { name: "iDesk", make: "Bosch" } : null,
  };
}

describe("groupAssetsByModel", () => {
  it("groups serialized assets of one model and sorts tags", () => {
    const items = groupAssetsByModel([
      asset("a1", "serialized", "m1", "TAG-102"),
      asset("b1", "bulk", null, "BULK-1"),
      asset("a2", "serialized", "m1", "TAG-100"),
      asset("a3", "serialized", null, "TAG-900"),
    ]);
    expect(items.map((item) => item.kind)).toEqual(["group", "single", "single"]);
    const first = items[0];
    if (first.kind !== "group") throw new Error("expected group");
    expect(first.group.label).toBe("iDesk");
    expect(first.group.make).toBe("Bosch");
    expect(first.group.rows.map((row) => row.asset_tag)).toEqual([
      "TAG-100",
      "TAG-102",
    ]);
    expect(items[2].kind === "single" && items[2].asset.asset_tag).toBe("TAG-900");
  });

  it("leaves bulk rows untouched and handles a single asset", () => {
    const bulk = asset("b1", "bulk", "m1", "BULK-1");
    expect(groupAssetsByModel([bulk])).toEqual([
      { kind: "single", asset: bulk },
    ]);
  });

  it("maps raw assets to list rows in grouped order", () => {
    const items = toAssetListItems(
      [
        asset("a1", "serialized", "m1", "TAG-102"),
        asset("a2", "serialized", "m1", "TAG-100"),
      ],
      (row): AssetListRow => ({
        id: row.id,
        tag: row.asset_tag,
        name: row.name,
        kind: row.kind,
        serialOrQty: "—",
        model: row.models?.name ?? null,
        location: null,
        status: "available",
        href: `/inv/assets/${row.id}`,
      }),
    );
    expect(items).toHaveLength(1);
    if (items[0].kind !== "group") throw new Error("expected group");
    expect(items[0].group.rows.map((row) => row.tag)).toEqual([
      "TAG-100",
      "TAG-102",
    ]);
  });
});
