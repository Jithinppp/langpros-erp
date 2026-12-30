import * as pdfmakeModule from "pdfmake";
import type {
  Content,
  TableCell,
  TDocumentDefinitions,
} from "pdfmake/interfaces";
import Roboto from "pdfmake/fonts/Roboto";
import { orgName } from "./org";
import type { ExportDetail, ProjectExportData } from "./project-export";

const INK = "#000000";
const MUTED = "#7E7E7E";
const RULE = "#E5E5E5";
const CONTENT_WIDTH = 595.28 - 96;

// pdfmake's CJS export is an instance with this-bound methods; read the interop
// default so addFonts/createPdf run on the instance.
const pdfmake =
  (pdfmakeModule as unknown as { default?: typeof pdfmakeModule }).default ??
  pdfmakeModule;
pdfmake.addFonts(Roboto);
pdfmake.setUrlAccessPolicy(() => false);
pdfmake.setLocalAccessPolicy(() => true);

function detailStack(
  detail: ExportDetail,
  margin?: [number, number, number, number],
): Content {
  return {
    stack: [
      {
        text: detail.label.toUpperCase(),
        fontSize: 7,
        color: MUTED,
        characterSpacing: 0.5,
        margin: [0, 0, 0, 2],
      },
      { text: detail.value, fontSize: 9.5, color: INK },
    ],
    ...(margin ? { margin } : {}),
  };
}

export async function renderProjectPdf(
  data: ProjectExportData,
): Promise<Buffer> {
  return pdfmake.createPdf(buildProjectPdfDefinition(data)).getBuffer();
}

export function buildProjectPdfDefinition(
  data: ProjectExportData,
): TDocumentDefinitions {
  const details = data.details.filter((detail) => detail.value.length > 0);
  const gridDetails = details.filter((detail) => !detail.wide);
  const wideDetails = details.filter((detail) => detail.wide);

  const content: Content[] = [
    {
      text: orgName.toUpperCase(),
      fontSize: 7.5,
      bold: true,
      color: MUTED,
      characterSpacing: 0.8,
    },
    {
      text: data.eventName?.trim() || "Untitled project",
      fontSize: 20,
      bold: true,
      color: INK,
      margin: [0, 2, 0, 2],
    },
    { text: data.jobId, fontSize: 9, color: MUTED },
    {
      canvas: [
        {
          type: "line",
          x1: 0,
          y1: 0,
          x2: CONTENT_WIDTH,
          y2: 0,
          lineWidth: 0.7,
          lineColor: RULE,
        },
      ],
      margin: [0, 14, 0, 16],
    },
  ];

  if (gridDetails.length > 0) {
    const body: TableCell[][] = [];
    for (let i = 0; i < gridDetails.length; i += 2) {
      const first = detailStack(gridDetails[i]);
      const second = gridDetails[i + 1];
      body.push(second ? [first, detailStack(second)] : [first, {}]);
    }
    content.push({
      table: { widths: ["*", "*"], body },
      layout: {
        hLineWidth: () => 0,
        vLineWidth: () => 0,
        paddingLeft: () => 0,
        paddingRight: () => 16,
        paddingTop: () => 0,
        paddingBottom: () => 10,
      },
    });
  }

  for (const detail of wideDetails) {
    content.push(detailStack(detail, [0, 0, 0, 10]));
  }

  content.push({
    text: `Equipment (${data.equipment.length})`,
    fontSize: 11,
    bold: true,
    color: INK,
    margin: [0, 22, 0, 10],
  });

  if (data.equipment.length === 0) {
    content.push({
      text: "No equipment on this project yet.",
      fontSize: 9,
      color: MUTED,
    });
  } else {
    const header: TableCell[] = [
      "Type",
      "Item",
      "Tag",
      "Qty",
      "Vendor",
    ].map((label, index) => ({
      text: label.toUpperCase(),
      fontSize: 7,
      bold: true,
      color: MUTED,
      characterSpacing: 0.5,
      alignment: index === 3 ? "right" : "left",
    }));
    const body: TableCell[][] = [header];
    for (const row of data.equipment) {
      body.push([
        { text: row.type, fontSize: 8.5, color: INK },
        { text: row.item, fontSize: 8.5, color: INK },
        { text: row.tag || "—", fontSize: 8.5, color: INK },
        {
          text: String(row.qty),
          fontSize: 8.5,
          color: INK,
          alignment: "right",
        },
        { text: row.vendor || "—", fontSize: 8.5, color: INK },
      ]);
    }
    content.push({
      table: {
        headerRows: 1,
        widths: [62, "*", 128, 30, 84],
        body,
      },
      layout: {
        hLineWidth: (i, node) =>
          i === 0 || i === node.table.body.length ? 0 : 0.5,
        vLineWidth: () => 0,
        hLineColor: () => RULE,
        paddingTop: () => 6,
        paddingBottom: () => 6,
        paddingLeft: () => 0,
        paddingRight: () => 6,
      },
    });
  }

  const definition: TDocumentDefinitions = {
    pageSize: "A4",
    pageMargins: [48, 52, 48, 56],
    info: { title: `Project ${data.jobId}`, author: orgName },
    defaultStyle: { font: "Roboto", fontSize: 9, color: INK, lineHeight: 1.35 },
    content,
    footer: (currentPage, pageCount) => ({
      margin: [48, 20, 48, 0],
      columns: [
        { text: `Generated ${data.generatedOn}`, fontSize: 7.5, color: MUTED },
        {
          text: `Page ${currentPage} of ${pageCount}`,
          fontSize: 7.5,
          color: MUTED,
          alignment: "right",
        },
      ],
    }),
  };

  return definition;
}
