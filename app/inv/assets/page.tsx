import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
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
    query = query.or(`name.ilike.%${q}%,asset_tag.ilike.%${q}%,serial_number.ilike.%${q}%`);
  }

  const { data } = await query;
  const rows = (data as unknown as AssetRow[]) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Assets
        </h1>
        <Link
          href="/inv/assets/new"
          className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark"
        >
          New asset
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {KINDS.map((k) => (
          <Link
            key={k.value}
            href={`/inv/assets${k.value ? `?kind=${k.value}` : ""}`}
            className={`rounded-md px-3 py-1.5 text-sm ${
              (kind ?? "") === k.value
                ? "bg-brand text-white"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
            }`}
          >
            {k.label}
          </Link>
        ))}
        <form className="ml-auto" action="/inv/assets">
          {kind && <input type="hidden" name="kind" value={kind} />}
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Search tag, name, serial…"
            className="rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm"
          />
        </form>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 text-left text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">Tag</th>
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Kind</th>
              <th className="px-4 py-2 font-medium">Serial / Qty</th>
              <th className="px-4 py-2 font-medium">Model</th>
              <th className="px-4 py-2 font-medium">Location</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2 font-medium"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((a) => (
              <tr key={a.id} className="hover:bg-slate-50">
                <td className="px-4 py-2 font-mono text-xs text-slate-600">
                  {a.asset_tag ?? "—"}
                </td>
                <td className="px-4 py-2 text-slate-900">{a.name ?? "—"}</td>
                <td className="px-4 py-2 text-slate-600">{a.kind}</td>
                <td className="px-4 py-2 text-slate-600">
                  {a.kind === "bulk" ? a.quantity : (a.serial_number ?? "—")}
                </td>
                <td className="px-4 py-2 text-slate-600">
                  {a.models?.name ?? "—"}
                </td>
                <td className="px-4 py-2 text-slate-600">
                  {a.locations?.name ?? "—"}
                </td>
                <td className="px-4 py-2 text-slate-600">{a.status}</td>
                <td className="px-4 py-2 text-right">
                  <div className="flex justify-end gap-2">
                    <Link
                      href={`/inv/assets/${a.id}`}
                      className="text-slate-500 hover:text-brand"
                    >
                      View
                    </Link>
                    <form action={deleteAsset}>
                      <input type="hidden" name="id" value={a.id} />
                      <button className="text-slate-500 hover:text-red-600">
                        Delete
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                  No assets found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
