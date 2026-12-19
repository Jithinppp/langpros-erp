// Serialized assets group by model on inventory lists: one row shows the
// count, expanding to every physical tag. Bulk stock, kits and model-less
// serialized items stay on their own rows.

import type { AssetKind, AssetStatus } from "./types";

export type AssetGroupableRow = {
  id: string;
  kind: AssetKind;
  model_id: string | null;
  asset_tag: string | null;
  models: { name?: string | null; make?: string | null } | null;
};

export type AssetGroup<T> = {
  modelId: string;
  label: string;
  make: string | null;
  rows: T[];
};

export type AssetDisplayItem<T> =
  | { kind: "group"; group: AssetGroup<T> }
  | { kind: "single"; asset: T };

export function groupAssetsByModel<T extends AssetGroupableRow>(
  rows: T[],
): AssetDisplayItem<T>[] {
  const items: AssetDisplayItem<T>[] = [];
  const byModel = new Map<string, AssetGroup<T>>();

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
      const ta = a.asset_tag ?? null;
      const tb = b.asset_tag ?? null;
      if (ta == null && tb == null) return 0;
      if (ta == null) return 1;
      if (tb == null) return -1;
      return ta < tb ? -1 : ta > tb ? 1 : 0;
    });
  }

  return items;
}

export type AssetListNote = { text: string; accent?: boolean };

export type AssetListRow = {
  id: string;
  tag: string | null;
  name: string | null;
  kind: AssetKind;
  serialOrQty: string;
  model: string | null;
  location: string | null;
  status: AssetStatus;
  href: string;
  notes?: AssetListNote[];
};

export type AssetListGroup = {
  modelId: string;
  label: string;
  make: string | null;
  rows: AssetListRow[];
};

export type AssetListItem =
  | { kind: "group"; group: AssetListGroup }
  | { kind: "single"; asset: AssetListRow };

export function toAssetListItems<T extends AssetGroupableRow>(
  rows: T[],
  toRow: (row: T) => AssetListRow,
): AssetListItem[] {
  return groupAssetsByModel(rows).map((item) =>
    item.kind === "group"
      ? {
          kind: "group",
          group: {
            modelId: item.group.modelId,
            label: item.group.label,
            make: item.group.make,
            rows: item.group.rows.map(toRow),
          },
        }
      : { kind: "single", asset: toRow(item.asset) },
  );
}
