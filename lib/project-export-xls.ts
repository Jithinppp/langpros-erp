import { Workbook } from "exceljs";
import { orgName } from "./org";
import type { ProjectExportData } from "./project-export";

const MUTED = "FF686B82";
const HEADER_FILL = "FFF5F5F7";

export async function renderProjectXlsx(
  data: ProjectExportData,
): Promise<Buffer> {
  const workbook = new Workbook();
  workbook.creator = orgName;
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Project");
  sheet.columns = [
    { key: "a", width: 22 },
    { key: "b", width: 42 },
    { key: "c", width: 46 },
    { key: "d", width: 8 },
    { key: "e", width: 26 },
  ];

  const addDetail = (label: string, value: string) => {
    const row = sheet.addRow({ a: label, b: value });
    row.getCell("a").font = { bold: true };
    row.getCell("b").alignment = { vertical: "top", wrapText: true };
  };
  addDetail("Job number", data.jobId);
  for (const detail of data.details) addDetail(detail.label, detail.value);

  sheet.addRow([]);
  const title = sheet.addRow([`Equipment (${data.equipment.length})`]);
  title.getCell(1).font = { bold: true };

  const header = sheet.addRow(["Type", "Item", "Tag", "Qty", "Vendor"]);
  header.font = { bold: true };
  header.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: HEADER_FILL },
    };
  });
  header.getCell(4).alignment = { horizontal: "right" };

  if (data.equipment.length === 0) {
    const row = sheet.addRow(["No equipment on this project yet."]);
    row.getCell(1).font = { color: { argb: MUTED } };
  } else {
    for (const item of data.equipment) {
      const row = sheet.addRow([
        item.type,
        item.item,
        item.tag,
        item.qty,
        item.vendor,
      ]);
      row.getCell(4).alignment = { horizontal: "right" };
    }
  }

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
