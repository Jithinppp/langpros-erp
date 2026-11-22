import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { orgName } from "@/lib/org";
import { encodeCode128, encodeQrMatrix } from "@/lib/labels";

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

function barcodeSvg(text: string): string {
  const bits = encodeCode128(text);
  const barW = 2.6;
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

export default async function CaseLabelPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ format?: string }>;
}) {
  const { id } = await params;
  const { format } = await searchParams;
  const supabase = await createServerClient();

  const [{ data: unitCase }, { count }] = await Promise.all([
    supabase
      .from("unit_cases")
      .select("code, name")
      .eq("id", id)
      .single(),
    supabase
      .from("numbered_units")
      .select("id", { head: true, count: "exact" })
      .eq("case_id", id)
      .is("deleted_at", null),
  ]);

  if (!unitCase) notFound();

  const subtitle = `${count ?? 0} ${(count ?? 0) === 1 ? "unit" : "units"}`;
  const sticker =
    format === "barcode" ? barcodeSvg(unitCase.code) : qrSvg(unitCase.code);
  const autoPrint = format === "barcode" || format === "qr";

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <title>Label {unitCase.code}</title>
        <style>{`
          @page { size: 4in 2in; margin: 0; }
          @media print {
            body { margin: 0; background: transparent !important; }
            .no-print, .print-only { display: none !important; }
            .print-only { display: block !important; }
          }
        `}</style>
      </head>
      <body className="bg-page text-ink">
        <div className="print-only bg-white border border-line rounded-md shadow-sm p-1 inline-block">
          <div className="flex flex-col items-center gap-1 px-2 pb-2">
            <span className="text-[11px] font-medium text-muted">{orgName}</span>
            <span className="font-mono text-[14px] font-semibold text-ink">{unitCase.code}</span>
            <span className="text-[12px] text-muted">{unitCase.name}</span>
            <span className="text-[12px] text-muted">{subtitle}</span>
          </div>
          <div className="mx-auto" dangerouslySetInnerHTML={{ __html: sticker }} />
        </div>

        <div className="no-print px-4 py-4 space-y-4">
          <p className="muted">
            Sticker prints at ~2×1 inch. Scanning it checks the whole case —
            every unit recorded inside goes out or in together.
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-primary"
            >
              Print label
            </button>
            <button
              type="button"
              onClick={() => window.close()}
              className="btn-ghost"
            >
              Close
            </button>
          </div>
        </div>
        <script
          dangerouslySetInnerHTML={{
            __html: `${autoPrint ? "window.print();" : ""}`,
          }}
        />
      </body>
    </html>
  );
}
