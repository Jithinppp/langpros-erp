import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import DetailGrid from "@/components/detail-grid";
import StatusBadge from "@/components/status-badge";
import { companyDay, formatWhen } from "@/lib/when";
import { purchaseLine } from "@/lib/purchases";
import type { Asset } from "@/lib/types";
import { Badge } from "@/components/ui/badge";

type AssetRow = Asset & {
  models: { name: string | null } | null;
  locations: { name: string | null } | null;
  purchases: {
    id: string;
    invoice_no: string | null;
    purchase_date: string | null;
    suppliers: { name: string | null } | null;
  } | null;
};

type ImageRow = { id: string; storage_path: string };
type ScheduleRow = { id: string; name: string; next_due_date: string | null };
type RecordRow = { id: string; type: string; date: string | null };
type KitChild = {
  id: string;
  asset_tag: string | null;
  name: string | null;
  kind: string;
};

function publicUrl(path: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/asset-images/${path}`;
}

// The same read-only asset card for PM and TECH: facts, photos and service
// history, with no edit doors.
export default async function AssetReadOnlyDetail({
  id,
  basePath,
  sectionLabel,
  purchasesBase,
}: {
  id: string;
  /** Where this copy lives, e.g. /pm/assets or /tech/assets. */
  basePath: string;
  sectionLabel: string;
  /** Where this role reads purchases, if it has a purchases page. */
  purchasesBase?: string;
}) {
  const supabase = await createServerClient();

  const [asset, images, schedules, records] = await Promise.all([
    supabase
      .from("assets")
      .select(
        "*, models(name), locations(name), purchases(id, invoice_no, purchase_date, suppliers(name))",
      )
      .eq("id", id)
      .single(),
    supabase
      .from("asset_images")
      .select("id, storage_path")
      .eq("asset_id", id)
      .order("created_at"),
    supabase
      .from("maintenance_schedules")
      .select("id, name, next_due_date")
      .eq("asset_id", id)
      .order("next_due_date"),
    supabase
      .from("maintenance_records")
      .select("id, type, date")
      .eq("asset_id", id)
      .order("date", { ascending: false })
      .limit(10),
  ]);
  if (!asset.data) notFound();
  const a = asset.data as unknown as AssetRow;

  let parentKit: { id: string; asset_tag: string | null; name: string | null } | null =
    null;
  if (a.parent_kit_id) {
    const { data } = await supabase
      .from("assets")
      .select("id, asset_tag, name")
      .eq("id", a.parent_kit_id)
      .single();
    parentKit = data;
  }

  const kitItems: KitChild[] = a.kind === "kit"
    ? (((await supabase
        .from("assets")
        .select("id, asset_tag, name, kind")
        .eq("parent_kit_id", id)
        .order("asset_tag")).data ?? []) as KitChild[])
    : [];

  const today = companyDay();
  const overdue = schedules.data?.some(
    (row) => row.next_due_date && row.next_due_date.slice(0, 10) < today,
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">{sectionLabel}</p>
        <h1 className="page-title mt-1">{a.name ?? a.asset_tag ?? "Asset"}</h1>
        <p className="muted mt-1">
          <span className="font-mono">{a.asset_tag ?? "—"}</span>
          {" · "}
          <StatusBadge status={a.status} />
        </p>
      </div>

      <section className="card">
        <h2 className="card-title mb-3">Details</h2>
        <DetailGrid
          rows={[
            { label: "Kind", value: <span className="capitalize">{a.kind}</span>, icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" /></svg> },
            {
              label: "Serial / Qty",
              value:
                a.kind === "bulk"
                  ? `${a.quantity ?? "—"} units`
                  : (a.serial_number ?? "—"),
              icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M7 20l4-16M17 20l-4-16M2 12h20" /></svg>,
            },
            { label: "Model", value: a.models?.name ?? "—", icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" /></svg> },
            { label: "Location", value: a.locations?.name ?? "—", icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 10m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0" /></svg> },
            {
              label: "Purchase",
              value: a.purchases
                ? (() => {
                    const line = purchaseLine({
                      invoice_no: a.purchases.invoice_no,
                      supplier_name: a.purchases.suppliers?.name ?? null,
                      purchase_date: a.purchases.purchase_date,
                    });
                    return purchasesBase ? (
                      <Link
                        href={`${purchasesBase}/${a.purchases.id}`}
                        className="text-brand hover:underline"
                      >
                        {line}
                      </Link>
                    ) : (
                      line
                    );
                  })()
                : "—",
              icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8" /></svg>,
            },
            {
              label: "In kit",
              value: parentKit ? (
                <Link
                  href={`${basePath}/${parentKit.id}`}
                  className="font-mono text-brand hover:underline"
                >
                  {parentKit.asset_tag ?? parentKit.name}
                </Link>
              ) : (
                "—"
              ),
              icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.27 6.96L12 12.01l8.73-5.05M12 22.08V12" /></svg>,
            },
          ]}
        />
      </section>

      {images.data && images.data.length > 0 && (
        <section className="card">
          <h2 className="card-title mb-3">Photos</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {(images.data as ImageRow[]).map((img) => (
              <Image
                key={img.id}
                src={publicUrl(img.storage_path)}
                alt={`Photo of ${a.name ?? "the asset"}`}
                width={400}
                height={400}
                sizes="(max-width: 640px) 50vw, 33vw"
                className="aspect-square w-full rounded-lg border border-line object-cover"
              />
            ))}
          </div>
        </section>
      )}

      {a.kind === "kit" && (
        <section className="card">
          <h2 className="card-title mb-3">Kit contents</h2>
          {kitItems.length === 0 ? (
            <p className="muted">Empty kit.</p>
          ) : (
            <ul className="row-divide">
              {kitItems.map((kid) => (
                <li key={kid.id} className="flex items-center gap-2 py-2.5 text-sm">
                  <Link
                    href={`${basePath}/${kid.id}`}
                    className="font-mono text-[13px] text-brand hover:underline"
                  >
                    {kid.asset_tag ?? "—"}
                  </Link>
                  <span className="text-muted">{kid.name ?? ""}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="card">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="card-title">Maintenance</h2>
          {overdue && (
            <Badge variant="secondary" className="badge bg-negative-soft text-negative">overdue</Badge>
          )}
        </div>
        {(schedules.data ?? []).length === 0 ? (
          <p className="muted">No recurring schedule on this asset.</p>
        ) : (
          <ul className="row-divide">
            {(schedules.data as ScheduleRow[]).map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between gap-3 py-2.5 text-sm"
              >
                <span className="text-ink">{row.name}</span>
                <span
                  className={`shrink-0 font-medium ${
                    row.next_due_date && row.next_due_date.slice(0, 10) < today
                      ? "text-negative"
                      : "text-warning"
                  }`}
                >
                  {formatWhen(row.next_due_date) ?? "—"}
                </span>
              </li>
            ))}
          </ul>
        )}
        {(records.data ?? []).length > 0 && (
          <div className="mt-4">
            <p className="section-label">Recent records</p>
            <ul className="row-divide mt-1">
              {(records.data as RecordRow[]).map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="capitalize text-ink">{row.type}</span>
                  <span className="shrink-0 text-muted">
                    {formatWhen(row.date) ?? "—"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
