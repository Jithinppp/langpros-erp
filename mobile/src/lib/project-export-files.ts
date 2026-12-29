import { File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import {
  exportFilename,
  renderProjectHtml,
  renderProjectXlsx,
  type ProjectExportData,
} from "./project-export";

async function shareFile(
  uri: string,
  mimeType: string,
  UTI: string,
  dialogTitle: string,
) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing is not available on this device.");
  }
  await Sharing.shareAsync(uri, { mimeType, UTI, dialogTitle });
}

export async function shareProjectPdf(data: ProjectExportData): Promise<void> {
  const result = await Print.printToFileAsync({
    html: renderProjectHtml(data),
    width: 595,
    height: 842,
  });
  const pdf = new File(result.uri);
  try {
    const filename = exportFilename(data.jobId, data.eventName, "pdf");
    const target = new File(pdf.parentDirectory, filename);
    if (target.exists) target.delete();
    pdf.rename(filename);
  } catch {
    // Keep the generated cache filename if rename is unavailable.
  }
  await shareFile(pdf.uri, "application/pdf", "com.adobe.pdf", "Project PDF");
}

export async function shareProjectXls(data: ProjectExportData): Promise<void> {
  const file = new File(
    Paths.cache,
    exportFilename(data.jobId, data.eventName, "xlsx"),
  );
  file.create({ overwrite: true });
  await file.write(renderProjectXlsx(data));
  await shareFile(
    file.uri,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "org.openxmlformats.spreadsheetml.sheet",
    "Project XLS",
  );
}
