"use client";

import { barcodeSvg, qrSvg } from "@/lib/labels";
import { useState } from "react";

export default function AssetLabel({
  assetTag,
  name,
  modelName,
  serialNumber,
  org,
  assetId,
  labelBasePath = "/inv/assets",
}: {
  assetTag: string | null;
  name: string | null;
  modelName: string | null;
  serialNumber: string | null;
  org: string;
  assetId: string;
  labelBasePath?: string;
}) {
  const [format, setFormat] = useState<"qr" | "barcode">("qr");

  if (!assetTag) return null;

  const displayName = name ?? modelName ?? "Asset";
  const printHref = `${labelBasePath}/${assetId}/label?format=${format}`;

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="mb-3 flex items-center gap-3">
          <h2 className="card-title">Label</h2>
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

        <div className="mt-3 flex items-center gap-3">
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
