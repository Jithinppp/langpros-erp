// Pure shaping for a project's client-facing export: the details block and
// one row per equipment line, shared by the PDF and XLSX renderers.

import { formatWhen } from "./when";

export type ExportLine = {
  quantity: number;
  subrent: boolean;
  asset_id: string | null;
  model_id: string | null;
  assets: {
    asset_tag: string | null;
    name: string | null;
    kind: string;
    model_id: string | null;
    models: { name: string | null; make: string | null } | null;
  } | null;
  models: { name: string | null; make: string | null } | null;
  suppliers: { name: string | null } | null;
};

export type EquipmentRow = {
  type: "Kit" | "Serialized" | "Bulk" | "Numbered" | "Sub-rent";
  item: string;
  tag: string;
  qty: number;
  vendor: string;
};

export type ExportDetail = { label: string; value: string; wide?: boolean };

export type ExportProject = {
  job_id: string;
  status: string;
  event_name: string | null;
  event_start_date: string | null;
  event_end_date: string | null;
  load_in_date: string | null;
  load_out_date: string | null;
  hall_name: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  clients: { name: string | null } | null;
  project_types: { name: string | null } | null;
  venues: { name: string | null } | null;
};

export type ProjectExportData = {
  jobId: string;
  eventName: string | null;
  status: string;
  generatedOn: string;
  details: ExportDetail[];
  equipment: EquipmentRow[];
};

const TYPE_ORDER: EquipmentRow["type"][] = [
  "Kit",
  "Serialized",
  "Bulk",
  "Numbered",
  "Sub-rent",
];

const joinParts = (...parts: (string | null | undefined)[]) =>
  parts.filter((part): part is string => Boolean(part)).join(" ");

export function buildProjectDetails(
  project: ExportProject,
  pmName: string | null,
  crew: string[],
): ExportDetail[] {
  const showStart = formatWhen(project.event_start_date);
  const showEnd = formatWhen(project.event_end_date);
  const showTimes =
    showStart && showEnd ? `${showStart} – ${showEnd}` : (showStart ?? showEnd);
  const address = [project.address, project.city].filter(Boolean).join(", ");
  const crewNames = crew.filter(Boolean).join(", ");

  const entries: ExportDetail[] = [
    { label: "Client", value: project.clients?.name ?? "" },
    { label: "Project type", value: project.project_types?.name ?? "" },
    { label: "Event", value: project.event_name ?? "" },
    { label: "Status", value: project.status.replace("_", " ") },
    { label: "Show times", value: showTimes ?? "" },
    { label: "Load-in", value: formatWhen(project.load_in_date) ?? "" },
    { label: "Load-out", value: formatWhen(project.load_out_date) ?? "" },
    { label: "Venue", value: project.venues?.name ?? "" },
    { label: "Hall", value: project.hall_name ?? "" },
    { label: "PM in charge", value: pmName ?? "" },
    { label: "Address", value: address, wide: true },
    { label: "Crew", value: crewNames, wide: true },
    { label: "Notes", value: project.notes ?? "", wide: true },
  ];

  return entries.filter((entry) => entry.value.trim().length > 0);
}

type SerializedGroup = {
  item: string;
  tags: string[];
  qty: number;
};

export function buildEquipmentRows(lines: ExportLine[]): EquipmentRow[] {
  const rows: EquipmentRow[] = [];
  const groups = new Map<string, SerializedGroup>();

  for (const line of lines) {
    const assets = line.assets;

    if (line.subrent) {
      rows.push({
        type: "Sub-rent",
        item:
          joinParts(line.models?.make, line.models?.name) ||
          joinParts(assets?.models?.make, assets?.models?.name) ||
          assets?.name ||
          "Item",
        tag: "",
        qty: line.quantity,
        vendor: line.suppliers?.name ?? "",
      });
      continue;
    }

    if (assets) {
      if (
        assets.kind === "serialized" &&
        line.asset_id != null &&
        assets.model_id != null
      ) {
        const item =
          joinParts(assets.models?.make, assets.models?.name) ||
          assets.name ||
          "Item";
        let group = groups.get(assets.model_id);
        if (!group) {
          group = { item, tags: [], qty: 0 };
          groups.set(assets.model_id, group);
        }
        if (assets.asset_tag) group.tags.push(assets.asset_tag);
        group.qty += 1;
        continue;
      }

      if (assets.kind === "kit") {
        rows.push({
          type: "Kit",
          item:
            assets.name ||
            assets.models?.name ||
            line.models?.name ||
            "Item",
          tag: assets.asset_tag ?? "",
          qty: line.quantity,
          vendor: "",
        });
        continue;
      }

      if (assets.kind === "serialized") {
        rows.push({
          type: "Serialized",
          item:
            assets.name ||
            joinParts(assets.models?.make, assets.models?.name) ||
            "Item",
          tag: assets.asset_tag ?? "",
          qty: line.quantity,
          vendor: "",
        });
        continue;
      }

      rows.push({
        type: "Bulk",
        item:
          assets.name ||
          assets.models?.name ||
          line.models?.name ||
          "Item",
        tag: assets.asset_tag ?? "",
        qty: line.quantity,
        vendor: "",
      });
      continue;
    }

    if (line.model_id != null) {
      rows.push({
        type: "Numbered",
        item: joinParts(line.models?.make, line.models?.name) || "Item",
        tag: "",
        qty: line.quantity,
        vendor: "",
      });
    }
  }

  for (const group of groups.values()) {
    rows.push({
      type: "Serialized",
      item: group.item,
      tag: group.tags.sort().join(", "),
      qty: group.qty,
      vendor: "",
    });
  }

  return rows.sort(
    (a, b) =>
      TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) ||
      a.item.localeCompare(b.item) ||
      a.tag.localeCompare(b.tag),
  );
}

export function exportFilename(
  jobId: string,
  eventName: string | null,
  ext: "pdf" | "xlsx",
): string {
  const safeJob = jobId.replace(/[^A-Za-z0-9._-]+/g, "-");
  const slug = (eventName ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return `${[safeJob, slug].filter(Boolean).join("-")}.${ext}`;
}
