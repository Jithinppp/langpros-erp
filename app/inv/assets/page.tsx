import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import StatusBadge from "@/components/status-badge";
import { deleteAsset } from "./actions";
import type { Asset, AssetKind } from "@/lib/types";

type AssetRow = Asset & {
  models: { name: string | null } | null;
  locations: { name: string | null } | null;
};

const KINDS: { value: AssetKind | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "serialized", label: "Serialized" },
  { value: "bulk", label: "Bulk" },
  { value: "kit", label: "Kits" },
];

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; q?: string; error?: string }>;
}) {
  const { kind, q, error } = await searchParams;
  const supabase = await createServerClient();

  let query = supabase
    .from("assets")
    .select("*, models(name), locations(name)")
    .order("created_at", { ascending: false });

  if (kind) query = query.eq("kind", kind as AssetKind);
  if (q) {
    query = query.or(
      `name.ilike.%${q}%,asset_tag.ilike.%${q}%,serial_number.ilike.%${q}%`,
    );
  }

  const { data } = await query;
  const rows = (data as unknown as AssetRow[]) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="section-label">Inventory</p>
          <h1 className="page-title mt-1">Assets</h1>
          <p className="muted mt-1">
            {rows.length} {rows.length === 1 ? "item" : "items"}
            {q ? ` matching “${q}”` : ""}
          </p>
        </div>
        <Link href="/inv/assets/new" className="btn-primary">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
            className="h-4 w-4"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          New asset
        </Link>
      </div>

      {error && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="card p-0">
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex flex-wrap gap-1.5">
            {KINDS.map((option) => (
              <Link
                key={option.value}
                href={`/inv/assets${option.value ? `?kind=${option.value}` : ""}`}
                className={
                  (kind ?? "") === option.value ? "pill-active" : "pill"
                }
              >
                {option.label}
              </Link>
            ))}
          </div>

          <form action="/inv/assets" className="relative w-full sm:w-64">
            {kind && <input type="hidden" name="kind" value={kind} />}
            <input
              name="q"
              defaultValue={q ?? ""}
              placeholder="Search tag, name, serial"
              aria-label="Search assets"
              className="w-full rounded-full border border-slate-200 bg-slate-50 py-2 pr-4 pl-9 text-sm text-ink placeholder:text-slate-400 focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/15 focus:outline-none"
            />
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            >
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="border-y border-slate-100 bg-slate-50/60">
              <tr>
                <th className="th">Tag</th>
                <th className="th">Name</th>
                <th className="th">Kind</th>
                <th className="th">Serial / Qty</th>
                <th className="th">Model</th>
                <th className="th">Location</th>
                <th className="th">Status</th>
                <th className="th" />
              </tr>
            </thead>
            <tbody className="row-divide">
              {rows.map((asset) => (
                <tr
                  key={asset.id}
                  className="transition-colors hover:bg-slate-50/70"
                >
                  <td className="td font-mono text-xs text-slate-500">
                    {asset.asset_tag ?? "—"}
                  </td>
                  <td className="td font-medium text-ink">
                    {asset.name ?? "—"}
                  </td>
                  <td className="td capitalize">{asset.kind}</td>
                  <td className="td">
                    {asset.kind === "bulk"
                      ? asset.quantity
                      : (asset.serial_number ?? "—")}
                  </td>
                  <td className="td">{asset.models?.name ?? "—"}</td>
                  <td className="td">{asset.locations?.name ?? "—"}</td>
                  <td className="td">
                    <StatusBadge status={asset.status} />
                  </td>
                  <td className="td text-right whitespace-nowrap">
                    <Link
                      href={`/inv/assets/${asset.id}`}
                      className="font-medium text-brand hover:text-brand-dark"
                    >
                      Open
                    </Link>
                    <form action={deleteAsset} className="inline">
                      <input type="hidden" name="id" value={asset.id} />
                      <button className="ml-4 text-slate-400 transition-colors hover:text-red-600">
                        Delete
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center">
                    <p className="text-sm font-medium text-ink">
                      No assets found
                    </p>
                    <p className="muted mt-1">
                      Try a different filter or{" "}
                      <Link href="/inv/assets/new" className="text-brand">
                        add an asset
                      </Link>
                      .
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
