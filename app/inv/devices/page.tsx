import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import StatusBadge from "@/components/status-badge";
import type { AssetStatus } from "@/lib/types";

type DeviceRow = {
  id: string;
  code: string;
  serial_number: string | null;
  status: AssetStatus;
  created_at: string;
  models: { name: string | null; make: string | null } | null;
  locations: { name: string | null } | null;
};

const PAGE = 50;

export default async function DevicesPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    page?: string;
    added?: string;
    first?: string;
    last?: string;
    error?: string;
  }>;
}) {
  const { q, page, added, first, last, error } = await searchParams;
  const supabase = await createServerClient();

  const pageNumber = Math.max(1, Number(page) || 1);
  const from = (pageNumber - 1) * PAGE;
  const cleanQ = q?.trim().replace(/[,%()]/g, " ") || "";

  let query = supabase
    .from("devices")
    .select(
      "id, code, serial_number, status, created_at, models(name, make), locations(name)",
      { count: "exact" },
    );
  if (cleanQ) {
    query = query.or(
      `code.ilike.%${cleanQ}%,serial_number.ilike.%${cleanQ}%`,
    );
  }

  const { data, count, error: queryError } = await query
    .order("code")
    .range(from, from + PAGE - 1);

  const rows = (data ?? []) as unknown as DeviceRow[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Devices</h1>
        <p className="muted mt-1">
          {total} {total === 1 ? "unit" : "units"}
          {cleanQ ? ` matching “${cleanQ}”` : ""}
          {" · numbered receivers, tour guides and similar gear"}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form action="/inv/devices" className="flex items-center gap-2">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Search code or serial"
            className="input w-64"
          />
          <button className="btn-ghost">Search</button>
        </form>
        <Link href="/inv/devices/new" className="btn-primary">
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
          Add units
        </Link>
      </div>

      {added && (
        <p className="rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Added {added} {Number(added) === 1 ? "unit" : "units"}
          {first && last ? ` · ${first} – ${last}` : ""}. Print their labels from
          each unit&apos;s page.
        </p>
      )}

      {(error || queryError) && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error ?? "Could not load the units."}
        </p>
      )}

      {rows.length === 0 ? (
        <div className="card">
          <p className="muted">
            {cleanQ
              ? "No unit matches that code or serial."
              : "No units yet. Add a few under a catalog model, e.g. Receivers → LBB4502/08 (Bosch)."}
          </p>
        </div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-line bg-page">
              <tr className="text-left">
                <th className="px-4 py-2 font-medium">Code</th>
                <th className="px-4 py-2 font-medium">Model</th>
                <th className="px-4 py-2 font-medium">Serial</th>
                <th className="px-4 py-2 font-medium">Location</th>
                <th className="px-4 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-2">
                    <Link
                      href={`/inv/devices/${row.id}`}
                      className="font-mono text-[13px] font-medium text-brand"
                    >
                      {row.code}
                    </Link>
                  </td>
                  <td className="px-4 py-2">
                    {[row.models?.make, row.models?.name]
                      .filter(Boolean)
                      .join(" ") || "—"}
                  </td>
                  <td className="px-4 py-2 text-muted">
                    {row.serial_number ?? "—"}
                  </td>
                  <td className="px-4 py-2 text-muted">
                    {row.locations?.name ?? "—"}
                  </td>
                  <td className="px-4 py-2">
                    <StatusBadge status={row.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-between">
          {pageNumber > 1 ? (
            <Link
              href={`/inv/devices?${new URLSearchParams({
                ...(q ? { q } : {}),
                page: String(pageNumber - 1),
              })}`}
              className="btn-ghost"
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="muted">
            Page {pageNumber} of {pages}
          </span>
          {pageNumber < pages ? (
            <Link
              href={`/inv/devices?${new URLSearchParams({
                ...(q ? { q } : {}),
                page: String(pageNumber + 1),
              })}`}
              className="btn-ghost"
            >
              Next
            </Link>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  );
}
