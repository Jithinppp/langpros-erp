"use client";

import { encodeCode128, encodeQrMatrix } from "@/lib/labels";
import { useState } from "react";

function barcodeSvg(text: string): string {
  const bits = encodeCode128(text);
  const barW = 2.6; // px per module
  const height = 40;
  const pad = 6;
  const width = bits.length * barW + pad * 2;
  const rects: string[] = [];
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === "1") {
      const x = pad + i * barW;
      rects.push(`<rect x="${x}" y="${pad}" width="${barW}" height="${height}" />`);
    }
  }
  return `<svg width="${width}" height="${height + pad * 2}" xmlns="http://www.w3.org/2000/svg">${rects.join("")}</svg>`;
}

function qrSvg(text: string): string {
  const matrix = encodeQrMatrix(text);
  const n = matrix.length;
  const pad = 8;
  const size = n * 6;
  const rows: string[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) {
        rows.push(`<rect x="${pad + c * 6}" y="${pad + r * 6}" width="6" height="6" />`);
      }
    }
  }
  return `<svg width="${size + pad * 2}" height="${size + pad * 2}" xmlns="http://www.w3.org/2000/svg">${rows.join("")}</svg>`;
}

export default function AssetLabel({
  assetTag,
  name,
  modelName,
  serialNumber,
  org,
  assetId,
}: {
  assetTag: string | null;
  name: string | null;
  modelName: string | null;
  serialNumber: string | null;
  org: string;
  assetId: string;
}) {
  const [format, setFormat] = useState<"qr" | "barcode">("qr");

  if (!assetTag) return null;

  const displayName = name ?? modelName ?? "Asset";
  const printHref = `/inv/assets/${assetId}/label?format=${format}`;

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="flex items-center justify-between gap-3">
          <h2 className="card-title">Label</h2>
          <span className="badge bg-page text-muted">{assetTag}</span>
        </div>

        <div className="flex flex-col items-center gap-4 p-4 border border-line rounded-xl bg-page">
          <div className="bg-white p-1 border border-line rounded-md shadow-sm">
            {format === "qr" ? (
              <div className="overflow-hidden rounded-sm">
                <div dangerouslySetInnerHTML={{ __html: qrSvg(assetTag) }} />
              </div>
            ) : (
              <div className="overflow-hidden rounded-sm">
                <div dangerouslySetInnerHTML={{ __html: barcodeSvg(assetTag) }} />
              </div>
            )}
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="text-[11px] font-medium text-muted">{org}</span>
            <span className="font-mono text-[13px] font-semibold text-ink">{assetTag}</span>
            <span className="text-[12px] text-muted">{displayName}</span>
            {serialNumber && <span className="text-[12px] text-muted">SN {serialNumber}</span>}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setFormat("qr")}
            className={`flex h-9 shrink-0 items-center gap-2 rounded-md px-2 text-[12.5px] font-medium transition-colors ${
              format === "qr" ? "bg-brand-soft text-brand" : "text-ink hover:bg-page"
            }`}
          >
            QR
          </button>
          <button
            type="button"
            onClick={() => setFormat("barcode")}
            className={`flex h-9 shrink-0 items-center gap-2 rounded-md px-2 text-[12.5px] font-medium transition-colors ${
              format === "barcode" ? "bg-brand-soft text-brand" : "text-ink hover:bg-page"
            }`}
          >
            Barcode
          </button>
          <a
            href={printHref}
            className="btn-primary ml-auto"
            target="_blank"
            rel="noopener noreferrer"
          >
            Print label
          </a>
        </div>
      </div>
    </div>
  );
}
