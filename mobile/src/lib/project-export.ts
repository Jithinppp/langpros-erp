import { strToU8, zipSync } from "fflate";
import { formatWhen } from "./format";

// Pure shaping for the mobile project export: same details + equipment rows
// as the web export, then simple HTML (for PDF) and XLSX builders.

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
  type: "Serialized" | "Bulk" | "Numbered" | "Sub-rent";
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

export const ORG_NAME =
  process.env.EXPO_PUBLIC_ORG_NAME?.trim() || "LangPros";

const TYPE_ORDER: EquipmentRow["type"][] = [
  "Serialized",
  "Bulk",
  "Numbered",
  "Sub-rent",
];

const joinParts = (...parts: (string | null | undefined)[]) =>
  parts.filter((part): part is string => Boolean(part)).join(" ");

const when = (value: string | null | undefined) =>
  value ? formatWhen(value) : null;

export function buildProjectDetails(
  project: ExportProject,
  pmName: string | null,
  crew: string[],
): ExportDetail[] {
  const showStart = when(project.event_start_date);
  const showEnd = when(project.event_end_date);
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
    { label: "Load-in", value: when(project.load_in_date) ?? "" },
    { label: "Load-out", value: when(project.load_out_date) ?? "" },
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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderProjectHtml(data: ProjectExportData): string {
  const details = data.details
    .map(
      (detail) =>
        `<div class="detail${detail.wide ? " wide" : ""}"><div class="label">${escapeHtml(detail.label.toUpperCase())}</div><div class="value">${escapeHtml(detail.value)}</div></div>`,
    )
    .join("");
  const rows = data.equipment
    .map(
      (row) =>
        `<tr><td>${escapeHtml(row.type)}</td><td>${escapeHtml(row.item)}</td><td>${escapeHtml(row.tag || "—")}</td><td class="num">${row.qty}</td><td>${escapeHtml(row.vendor || "—")}</td></tr>`,
    )
    .join("");
  const equipment = data.equipment.length
    ? `<table><thead><tr><th>Type</th><th>Item</th><th>Tag</th><th class="num">Qty</th><th>Vendor</th></tr></thead><tbody>${rows}</tbody></table>`
    : `<p class="muted">No equipment on this project yet.</p>`;

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<style>
  @page { size: A4; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Helvetica Neue", Arial, sans-serif; color: #000; font-size: 11px; line-height: 1.35; margin: 0; }
  .org { font-size: 9px; font-weight: 600; letter-spacing: 0.1em; color: #7E7E7E; }
  h1 { font-size: 22px; margin: 3px 0 2px; }
  .job { font-size: 11px; color: #7E7E7E; }
  hr { border: 0; border-top: 1px solid #E5E5E5; margin: 16px 0; }
  .details { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 20px; }
  .detail.wide { grid-column: 1 / -1; }
  .label { font-size: 8px; letter-spacing: 0.08em; color: #7E7E7E; margin-bottom: 2px; }
  .value { font-size: 11px; white-space: pre-wrap; }
  h2 { font-size: 13px; margin: 22px 0 8px; }
  table { width: 100%; border-collapse: collapse; }
  th { font-size: 8px; text-align: left; letter-spacing: 0.08em; color: #7E7E7E; padding: 5px 6px 5px 0; border-bottom: 1px solid #E5E5E5; }
  td { font-size: 10px; padding: 6px 6px 6px 0; border-bottom: 1px solid #E5E5E5; vertical-align: top; }
  th.num, td.num { text-align: right; padding-right: 0; }
  .muted { color: #7E7E7E; }
  .footer { margin-top: 18px; font-size: 9px; color: #7E7E7E; }
</style></head>
<body>
  <div class="org">${escapeHtml(ORG_NAME.toUpperCase())}</div>
  <h1>${escapeHtml(data.eventName?.trim() || "Untitled project")}</h1>
  <div class="job">${escapeHtml(data.jobId)}</div>
  <hr />
  <div class="details">${details}</div>
  <h2>Equipment (${data.equipment.length})</h2>
  ${equipment}
  <div class="footer">Generated ${escapeHtml(data.generatedOn)}</div>
</body></html>`;
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
}

function colName(index: number): string {
  let n = index + 1;
  let name = "";
  while (n > 0) {
    const rest = (n - 1) % 26;
    name = String.fromCharCode(65 + rest) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

type Cell = { value: string | number; style?: number };

function sheetXml(rows: Cell[][]): string {
  const body = rows
    .map((cells, rowIndex) => {
      const r = rowIndex + 1;
      const xml = cells
        .map((cell, colIndex) => {
          const ref = `${colName(colIndex)}${r}`;
          const style = cell.style ? ` s="${cell.style}"` : "";
          if (typeof cell.value === "number") {
            return `<c r="${ref}"${style}><v>${cell.value}</v></c>`;
          }
          return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${xmlEscape(cell.value)}</t></is></c>`;
        })
        .join("");
      return `<row r="${r}">${xml}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="24" customWidth="1"/><col min="2" max="2" width="40" customWidth="1"/><col min="3" max="3" width="42" customWidth="1"/><col min="4" max="4" width="8" customWidth="1"/><col min="5" max="5" width="26" customWidth="1"/></cols><sheetData>${body}</sheetData></worksheet>`;
}

// Minimal XLSX (OOXML) writer using stored files in a ZIP. No shared strings
// or external dependency beyond fflate; opens in Excel, Numbers and Sheets.
export function renderProjectXlsx(data: ProjectExportData): Uint8Array {
  const rows: Cell[][] = [
    [{ value: ORG_NAME.toUpperCase(), style: 2 }],
    [{ value: data.eventName?.trim() || "Untitled project", style: 5 }],
    [{ value: data.jobId, style: 2 }],
    [],
  ];
  for (const detail of data.details) {
    rows.push([
      { value: detail.label, style: 1 },
      { value: detail.value },
    ]);
  }
  rows.push([]);
  rows.push([{ value: `Equipment (${data.equipment.length})`, style: 1 }]);
  rows.push([
    { value: "Type", style: 3 },
    { value: "Item", style: 3 },
    { value: "Tag", style: 3 },
    { value: "Qty", style: 3 },
    { value: "Vendor", style: 3 },
  ]);
  if (data.equipment.length === 0) {
    rows.push([{ value: "No equipment on this project yet.", style: 2 }]);
  } else {
    for (const item of data.equipment) {
      rows.push([
        { value: item.type },
        { value: item.item },
        { value: item.tag },
        { value: item.qty, style: 4 },
        { value: item.vendor },
      ]);
    }
  }

  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><sz val="9"/><color rgb="FF7E7E7E"/><name val="Calibri"/></font><font><b/><sz val="16"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF5F5F7"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="right"/></xf><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

  const entries: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    ),
    "_rels/.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
    "xl/workbook.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Project" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ),
    "xl/worksheets/sheet1.xml": strToU8(sheetXml(rows)),
    "xl/styles.xml": strToU8(styles),
  };
  return zipSync(entries);
}
