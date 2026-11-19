import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { orgName } from "@/lib/org";
import { barcodeSvg, qrSvg } from "@/lib/labels";

export default async function DeviceLabelPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ format?: string }>;
}) {
  const { id } = await params;
  const { format } = await searchParams;
  const supabase = await createServerClient();

  const { data } = await supabase
    .from("devices")
    .select("id, code, serial_number, models(name, make)")
    .eq("id", id)
    .single();

  if (!data) notFound();

  const model = data.models as unknown as {
    name: string;
    make: string | null;
  } | null;
  const displayName =
    [model?.make, model?.name].filter(Boolean).join(" ") || "Device";
  const sticker =
    format === "barcode" ? barcodeSvg(data.code) : qrSvg(data.code);
  const autoPrint = format === "barcode" || format === "qr";

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <title>Label {data.code}</title>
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
            <span className="font-mono text-[14px] font-semibold text-ink">
              {data.code}
            </span>
            <span className="text-[12px] text-muted">{displayName}</span>
            {data.serial_number && (
              <span className="text-[12px] text-muted">
                SN {data.serial_number}
              </span>
            )}
          </div>
          <div
            className="mx-auto"
            dangerouslySetInnerHTML={{ __html: sticker }}
          />
        </div>

        <div className="no-print px-4 py-4 space-y-4">
          <p className="muted">
            Sticker prints at ~2×1 inch. Use QR for phone cameras, barcode for
            1D laser scanner guns.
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
          dangerouslySetInnerHTML={{ __html: `${autoPrint ? "window.print();" : ""}` }}
        />
      </body>
    </html>
  );
}
