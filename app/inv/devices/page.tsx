import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { categoryOptions } from "@/lib/categories";
import StatusBadge from "@/components/status-badge";
import type { AssetStatus } from "@/lib/types";

const PAGE = 50;

type DeviceRow = {
  id: string;
  code: string;
  serial_number: string | null;
  status: AssetStatus;
  models: {
    name: string;
    make: string | null;
    category_id: string;
    categories: { name: string } | null;
  } | null;
  locations: { name: string } | null;
};

export default async function DevicesPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    page?: string;
    added?: string;
    prefix?: string;
    error?: string;
  }>;
}) {
  const { q, category, page, added, prefix, error } = await searchParams;
  const current = Math.max(1, Number(page) || 1);
  const from = (current - 1) * PAGE;
  const supabase = await createServerClient();

  const cleanQ = q?.trim().replace(/[,%()]/g, " ") || "";
  let query = supabase
    .from("devices")
    .select(
      "id, code, serial_number, status, models!inner(name, make, category_id, categories(name)), locations(name)",
      { count: "exact" },
    )
    .order("code")
    .range(from, from + PAGE - 1);

  if (cleanQ) {
    query = query.or(`code.ilike.%${cleanQ}%,serial_number.ilike.%${cleanQ}%`);
  }
  if (category) {
    query = query.eq("models.category_id", category);
  }

  const [{ data, count, error: queryError }, { data: categories }, { data: models }] =
    await Promise.all([
      query,
      supabase.from("categories").select("*").order("name"),
      supabase.from("models").select("category_id, code").not("code", "is", null),
    ]);

  const rows = (data ?? []) as unknown as DeviceRow[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  // Only categories that actually have a coded model (i.e. can hold devices).
  const codedCategories = new Set((models ?? []).map((m) => m.category_id));
  const options = categoryOptions(categories ?? []).filter((option) =>
    codedCategories.has(option.id),
  );

  const link = (overrides: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const merged = { q, category, page, ...overrides };
    for (const [key, value] of Object.entries(merged)) {
      if (value) params.set(key, value);
    }
    const search = params.toString();
    return `/inv/devices${search ? `?${search}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Devices</h1>
        <p className="muted mt-1">
          {total} {total === 1 ? "unit" : "units"}
          {q ? ` matching “${q}”` : ""}
        </p>
      </div>

      <div className="flex justify-end">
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

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {added && (
        <p className="rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          Added {added} {Number(added) === 1 ? "unit" : "units"}
          {prefix ? ` under ${prefix}` : ""}.
        </p>
      )}

      <section className="card-flush">
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex flex-wrap gap-1.5">
            <Link
              href={link({ category: undefined, page: undefined })}
              className={!category ? "pill-active" : "pill"}
            >
              All
            </Link>
            {options.map((option) => (
              <Link
                key={option.id}
                href={link({ category: option.id, page: undefined })}
                className={category === option.id ? "pill-active" : "pill"}
              >
                {option.name}
              </Link>
            ))}
          </div>

          <form action="/inv/devices" className="relative w-full sm:w-64">
            {category && (
              <input type="hidden" name="category" value={category} />
            )}
            <input
              name="q"
              defaultValue={q ?? ""}
              placeholder="Search code or serial"
              aria-label="Search devices"
              className="w-full rounded-xl border border-line bg-white py-2 pr-3 pl-9 text-sm text-ink placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/15 focus:outline-none"
            />
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
            >
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
          </form>
        </div>

        {queryError && (
          <p className="px-5 pb-5 text-sm text-red-700 sm:px-6">
            Could not load devices.
          </p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-y border-line bg-page">
              <tr>
                <th className="th">Code</th>
                <th className="th">Model</th>
                <th className="th">Serial</th>
                <th className="th">Location</th>
                <th className="th">Status</th>
              </tr>
            </thead>
            <tbody className="row-divide">
              {rows.map((device) => (
                <tr
                  key={device.id}
                  className="relative transition-colors hover:bg-soft/70"
                >
                  <td className="td font-mono text-xs text-muted">
                    <Link
                      href={`/inv/devices/${device.id}`}
                      aria-label={`Open ${device.code}`}
                      className="absolute inset-0 rounded-sm focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none focus-visible:ring-inset"
                    />
                    {device.code}
                  </td>
                  <td className="td font-medium text-ink">
                    {device.models?.name ?? "—"}
                    <span className="mt-0.5 block text-[11px] font-normal text-muted">
                      {[device.models?.make, device.models?.categories?.name]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </td>
                  <td className="td">{device.serial_number ?? "—"}</td>
                  <td className="td">{device.locations?.name ?? "—"}</td>
                  <td className="td">
                    <StatusBadge status={device.status} />
                  </td>
                </tr>
              ))}
              {rows.length === 0 && !queryError && (
                <tr>
                  <td colSpan={5} className="td text-muted">
                    No devices yet. Use “Add units” to create a batch.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {pages > 1 && (
          <div className="flex items-center justify-between border-t border-line px-5 py-3 text-sm sm:px-6">
            <span className="muted">
              Page {current} of {pages}
            </span>
            <div className="flex gap-2">
              {current > 1 && (
                <Link
                  href={link({ page: String(current - 1) })}
                  className="btn-ghost"
                >
                  Previous
                </Link>
              )}
              {current < pages && (
                <Link
                  href={link({ page: String(current + 1) })}
                  className="btn-ghost"
                >
                  Next
                </Link>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
