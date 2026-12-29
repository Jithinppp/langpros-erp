import type { ProjectGearItem } from "./data";

export type ProjectGearGroup = {
  key: string;
  kind: "kit" | "model";
  label: string;
  code: string | null;
  rows: ProjectGearItem[];
};

export type ProjectGearDisplayItem =
  | { kind: "group"; group: ProjectGearGroup }
  | { kind: "single"; item: ProjectGearItem };

// Kit lines collapse into one kit row; remaining serialized project assets of
// one model collapse into a model group. Count lines, bulk assets, flight
// cases and model-less items stay as single rows.
export function groupProjectGear(
  items: ProjectGearItem[],
): ProjectGearDisplayItem[] {
  const display: ProjectGearDisplayItem[] = [];
  const kitGroups = new Map<string, ProjectGearGroup>();
  const byModel = new Map<string, ProjectGearGroup>();

  const pushGroup = (
    map: Map<string, ProjectGearGroup>,
    key: string,
    create: () => ProjectGearGroup,
    item: ProjectGearItem,
  ) => {
    let group = map.get(key);
    if (!group) {
      group = create();
      map.set(key, group);
      display.push({ kind: "group", group });
    }
    group.rows.push(item);
  };

  for (const item of items) {
    if (item.kit_id) {
      const kitId = item.kit_id;
      pushGroup(
        kitGroups,
        `kit:${kitId}`,
        () => ({
          key: `kit:${kitId}`,
          kind: "kit",
          label: item.kits?.name ?? "Kit",
          code: item.kits?.code ?? null,
          rows: [],
        }),
        item,
      );
      continue;
    }
    const asset = item.assets;
    const modelId = asset?.model_id ?? null;
    if (!asset || asset.kind !== "serialized" || !modelId) {
      display.push({ kind: "single", item });
      continue;
    }
    pushGroup(
      byModel,
      `model:${modelId}`,
      () => ({
        key: `model:${modelId}`,
        kind: "model",
        label:
          asset.models?.name ??
          item.models?.name ??
          asset.asset_tag ??
          asset.name ??
          "Gear",
        code: null,
        rows: [],
      }),
      item,
    );
  }

  const sortRows = (group: ProjectGearGroup) => {
    group.rows.sort((a, b) =>
      (a.assets?.asset_tag ?? "").localeCompare(b.assets?.asset_tag ?? ""),
    );
  };
  for (const group of kitGroups.values()) sortRows(group);
  for (const group of byModel.values()) sortRows(group);

  return display;
}
