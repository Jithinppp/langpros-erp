import { File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import {
  exportFilename,
  renderProjectHtml,
  renderProjectXlsx,
  type ProjectExportData,
} from "./project-export";

// PDF printing goes straight to the native print dialog (no intermediate
// share). XLS is generated in the cache root and shared/exported there so
// expo-sharing can always read it.
export async function printProjectPdf(data: ProjectExportData): Promise<void> {
  await Print.printAsync({ html: renderProjectHtml(data) });
}

export async function shareProjectXls(data: ProjectExportData): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing is not available on this device.");
  }
  const file = new File(
    Paths.cache,
    exportFilename(data.jobId, data.eventName, "xlsx"),
  );
  if (file.exists) file.delete();
  file.create({ overwrite: true });
  await file.write(renderProjectXlsx(data));
  await Sharing.shareAsync(file.uri, {
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    UTI: "org.openxmlformats.spreadsheetml.sheet",
    dialogTitle: "Project XLS",
  });
}
