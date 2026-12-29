import type { ProjectGearItem } from "./data";

export type ProjectGearGroup = {
  modelId: string;
  label: string;
  rows: ProjectGearItem[];
};

export type ProjectGearDisplayItem =
  | { kind: "group"; group: ProjectGearGroup }
  | { kind: "single"; item: ProjectGearItem };

// Serialized project assets of one model collapse into an expandable group;
// count lines, bulk assets, flight cases and model-less items stay as single rows.
export function groupProjectGear(
  items: ProjectGearItem[],
): ProjectGearDisplayItem[] {
  const display: ProjectGearDisplayItem[] = [];
  const byModel = new Map<string, ProjectGearGroup>();

  for (const item of items) {
    const asset = item.assets;
    const modelId = asset?.model_id ?? null;
    if (!asset || asset.kind !== "serialized" || !modelId) {
      display.push({ kind: "single", item });
      continue;
    }
    let group = byModel.get(modelId);
    if (!group) {
      group = {
        modelId,
        label:
          asset.models?.name ??
          item.models?.name ??
          asset.asset_tag ??
          asset.name ??
          "Gear",
        rows: [],
      };
      byModel.set(modelId, group);
      display.push({ kind: "group", group });
    }
    group.rows.push(item);
  }

  for (const group of byModel.values()) {
    group.rows.sort((a, b) =>
      (a.assets?.asset_tag ?? "").localeCompare(b.assets?.asset_tag ?? ""),
    );
  }

  return display;
}
