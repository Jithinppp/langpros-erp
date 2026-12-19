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

  const projectSheet = workbook.addWorksheet("Project");
  projectSheet.columns = [
    { key: "label", width: 22 },
    { key: "value", width: 70 },
  ];
  const addDetail = (label: string, value: string) => {
    const row = projectSheet.addRow({ label, value });
    row.getCell("label").font = { bold: true };
    row.getCell("value").alignment = { vertical: "top", wrapText: true };
  };
  addDetail("Job number", data.jobId);
  for (const detail of data.details) addDetail(detail.label, detail.value);

  const equipmentSheet = workbook.addWorksheet("Equipment");
  equipmentSheet.columns = [
    { key: "type", width: 14 },
    { key: "item", width: 42 },
    { key: "tag", width: 46 },
    { key: "qty", width: 8 },
    { key: "vendor", width: 26 },
  ];
  equipmentSheet.views = [{ state: "frozen", ySplit: 1 }];

  const header = equipmentSheet.addRow(["Type", "Item", "Tag", "Qty", "Vendor"]);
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
    const row = equipmentSheet.addRow(["No equipment on this project yet."]);
    row.getCell(1).font = { color: { argb: MUTED } };
  } else {
    for (const item of data.equipment) {
      const row = equipmentSheet.addRow([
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
