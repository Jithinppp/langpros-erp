// Serialized items group by model: a project needs 30 iDesks, not 30 rows.
// These helpers fold same-model serialized lines (or assets) into one display
// item while every unit underneath keeps its own record. Pure so they test
// without the database.

export type SerializedLineLike = {
  asset_id: string | null;
  subrent: boolean;
  assets: {
    kind: string;
    model_id: string | null;
    asset_tag: string | null;
    name: string | null;
    models: { name: string | null; make: string | null } | null;
  } | null;
};

export type SerializedGroup<T> = {
  modelId: string;
  label: string;
  make: string | null;
  lines: T[];
  out: number;
  back: number;
};

export type GearDisplayItem<T> =
  | { kind: "group"; group: SerializedGroup<T> }
  | { kind: "line"; line: T };

// Fold same-model serialized lines into one group (first line's position),
// keeping everything else as a single line in place. The group's lines are
// sorted by tag so the expanded list reads oldest-first.
export function groupGearLines<T extends SerializedLineLike>(
  lines: T[],
  openAssetIds: ReadonlySet<string>,
  returnedAssetIds: ReadonlySet<string>,
): GearDisplayItem<T>[] {
  const items: GearDisplayItem<T>[] = [];
  const byModel = new Map<string, SerializedGroup<T>>();

  for (const line of lines) {
    const assets = line.assets;
    if (
      line.subrent ||
      line.asset_id == null ||
      assets == null ||
      assets.kind !== "serialized" ||
      assets.model_id == null
    ) {
      items.push({ kind: "line", line });
      continue;
    }

    const modelId = assets.model_id;
    let group = byModel.get(modelId);
    if (!group) {
      group = {
        modelId,
        label: assets.models?.name ?? assets.name ?? "Unnamed",
        make: assets.models?.make ?? null,
        lines: [],
        out: 0,
        back: 0,
      };
      byModel.set(modelId, group);
      items.push({ kind: "group", group });
    }
    group.lines.push(line);
  }

  for (const group of byModel.values()) {
    group.lines.sort((a, b) => {
      const ta = a.assets?.asset_tag ?? null;
      const tb = b.assets?.asset_tag ?? null;
      if (ta == null && tb == null) return 0;
      if (ta == null) return 1;
      if (tb == null) return -1;
      return ta < tb ? -1 : ta > tb ? 1 : 0;
    });
    group.out = group.lines.filter(
      (l) => l.asset_id != null && openAssetIds.has(l.asset_id),
    ).length;
    group.back = group.lines.filter(
      (l) => l.asset_id != null && returnedAssetIds.has(l.asset_id),
    ).length;
  }

  return items;
}

export type SerializedModelRow = {
  modelId: string;
  label: string;
  make: string | null;
  available: number;
  weight_kg: number | null;
  dimensions: string | null;
  day_rate: number | null;
  replacement_cost: number | null;
};

export type SerializedAssetLike = {
  id?: string;
  kind: string;
  model_id: string | null;
  status: string;
  name: string | null;
  models: {
    name: string | null;
    make: string | null;
    weight_kg?: number | null;
    dimensions?: string | null;
    day_rate?: number | null;
    replacement_cost?: number | null;
  } | null;
};

export type SerializedBrowseItem<T> =
  | { kind: "model"; row: SerializedModelRow }
  | { kind: "single"; asset: T };

// Fold same-model serialized assets into one browse row with an available
// count; model-less serialized and other kinds stay single. Assets already on
// the project (`skipIds`) still group but never count as available.
export function groupSerializedAssets<T extends SerializedAssetLike>(
  assets: T[],
  skipIds: ReadonlySet<string> = new Set(),
): SerializedBrowseItem<T>[] {
  const items: SerializedBrowseItem<T>[] = [];
  const byModel = new Map<string, SerializedModelRow>();

  for (const asset of assets) {
    if (asset.kind !== "serialized" || asset.model_id == null) {
      items.push({ kind: "single", asset });
      continue;
    }
    let row = byModel.get(asset.model_id);
    if (!row) {
      row = {
        modelId: asset.model_id,
        label: asset.models?.name ?? asset.name ?? "Unnamed",
        make: asset.models?.make ?? null,
        available: 0,
        weight_kg: asset.models?.weight_kg ?? null,
        dimensions: asset.models?.dimensions ?? null,
        day_rate: asset.models?.day_rate ?? null,
        replacement_cost: asset.models?.replacement_cost ?? null,
      };
      byModel.set(asset.model_id, row);
      items.push({ kind: "model", row });
    }
    if (
      asset.status === "available" &&
      !(asset.id != null && skipIds.has(asset.id))
    ) {
      row.available++;
    }
  }

  return items;
}

// The partial-add message for a serialized group. When candidates simply run
// out (no unit failed), `firstError` is null and the reason must say so rather
// than render a literal "null".
export function serializedPartialError(
  added: number,
  requested: number,
  firstError: string | null,
): string | undefined {
  if (added >= requested) return undefined;
  return `${added} of ${requested} added — ${
    firstError ?? "No more available units of that model."
  }`;
}
