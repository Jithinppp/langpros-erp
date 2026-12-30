import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { orgName } from "@/lib/org";
import { barcodeSvg, qrSvg } from "@/lib/labels";
import LabelButtons from "@/components/label-buttons";

export default async function KitLabelPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ format?: string }>;
}) {
  const { id } = await params;
  const { format } = await searchParams;
  const supabase = await createServerClient();

  const [{ data: kit }, { count }] = await Promise.all([
    supabase.from("kits").select("code, name").eq("id", id).single(),
    supabase
      .from("kit_items")
      .select("asset_id", { head: true, count: "exact" })
      .eq("kit_id", id),
  ]);

  if (!kit) notFound();

  const countLabel = `${count ?? 0} ${(count ?? 0) === 1 ? "asset" : "assets"}`;
  const sticker =
    format === "barcode" ? barcodeSvg(kit.code) : qrSvg(kit.code);
  const autoPrint = format === "barcode" || format === "qr";

  return (
    <>
      <style>{`
        @page { size: 4in 2in; margin: 0; }
        @media print {
          body { margin: 0; background: transparent !important; }
          .no-print, .print-only { display: none !important; }
          .print-only { display: block !important; }
        }
      `}</style>
      <div className="print-only bg-white border border-line rounded-md shadow-sm p-1 inline-block">
        <div className="flex flex-col items-center gap-1 px-2 pb-2">
          <span className="text-xs font-medium text-muted">{orgName}</span>
          <span className="font-mono text-sm font-[540] text-ink">{kit.code}</span>
          <span className="text-xs text-muted">{kit.name}</span>
          <span className="text-xs text-muted">{countLabel}</span>
        </div>
        <div className="mx-auto" dangerouslySetInnerHTML={{ __html: sticker }} />
      </div>

      <div className="no-print px-4 py-4 space-y-4">
        <p className="muted">
          Sticker prints at ~2×1 inch. Scanning it checks the whole kit in or
          out — every asset currently booked as part of the kit moves together.
        </p>
        <LabelButtons autoPrint={autoPrint} />
      </div>
    </>
  );
}
