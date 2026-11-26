import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import DetailGrid from "@/components/detail-grid";
import StatusBadge from "@/components/status-badge";
import { companyDay, formatWhen } from "@/lib/when";
import type { Asset } from "@/lib/types";

type AssetRow = Asset & {
  models: { name: string | null } | null;
  locations: { name: string | null } | null;
  suppliers: { name: string | null } | null;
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
}: {
  id: string;
  /** Where this copy lives, e.g. /pm/assets or /tech/assets. */
  basePath: string;
  sectionLabel: string;
}) {
  const supabase = await createServerClient();

  const [asset, images, schedules, records] = await Promise.all([
    supabase
      .from("assets")
      .select("*, models(name), locations(name), suppliers(name)")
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
            { label: "Kind", value: <span className="capitalize">{a.kind}</span> },
            {
              label: "Serial / Qty",
              value:
                a.kind === "bulk"
                  ? `${a.quantity ?? "—"} units`
                  : (a.serial_number ?? "—"),
            },
            { label: "Model", value: a.models?.name ?? "—" },
            { label: "Location", value: a.locations?.name ?? "—" },
            { label: "Supplier", value: a.suppliers?.name ?? "—" },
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
            },
          ]}
        />
      </section>

      {images.data && images.data.length > 0 && (
        <section className="card">
          <h2 className="card-title mb-3">Photos</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {(images.data as ImageRow[]).map((img) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={img.id}
                src={publicUrl(img.storage_path)}
                alt={`Photo of ${a.name ?? "the asset"}`}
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
            <span className="badge bg-red-50 text-red-600">overdue</span>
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
                      ? "text-red-600"
                      : "text-amber-700"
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
