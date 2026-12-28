import type { AssetListRow } from "./data";

export type AssetGroup = {
  modelId: string;
  label: string;
  make: string | null;
  rows: AssetListRow[];
};

export type AssetDisplayItem =
  | { kind: "group"; group: AssetGroup }
  | { kind: "single"; asset: AssetListRow };

// Serialized assets of one model collapse into an expandable group; bulk
// assets and model-less serialized items stay as their own rows.
export function groupAssetsByModel(rows: AssetListRow[]): AssetDisplayItem[] {
  const items: AssetDisplayItem[] = [];
  const byModel = new Map<string, AssetGroup>();

  for (const row of rows) {
    if (row.kind !== "serialized" || row.model_id == null) {
      items.push({ kind: "single", asset: row });
      continue;
    }
    let group = byModel.get(row.model_id);
    if (!group) {
      group = {
        modelId: row.model_id,
        label: row.models?.name ?? row.asset_tag ?? "Unnamed",
        make: row.models?.make ?? null,
        rows: [],
      };
      byModel.set(row.model_id, group);
      items.push({ kind: "group", group });
    }
    group.rows.push(row);
  }

  for (const group of byModel.values()) {
    group.rows.sort((a, b) => {
      const ta = a.asset_tag;
      const tb = b.asset_tag;
      if (ta == null && tb == null) return 0;
      if (ta == null) return 1;
      if (tb == null) return -1;
      return ta < tb ? -1 : ta > tb ? 1 : 0;
    });
  }

  return items;
}
