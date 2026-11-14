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
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Assets
        </h1>
        <Link
          href="/inv/assets/new"
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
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
                ? "bg-zinc-900 text-white"
                : "bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-100"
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
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm"
          />
        </form>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-200 text-left text-zinc-500">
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
          <tbody className="divide-y divide-zinc-100">
            {rows.map((a) => (
              <tr key={a.id} className="hover:bg-zinc-50">
                <td className="px-4 py-2 font-mono text-xs text-zinc-600">
                  {a.asset_tag ?? "—"}
                </td>
                <td className="px-4 py-2 text-zinc-900">{a.name ?? "—"}</td>
                <td className="px-4 py-2 text-zinc-600">{a.kind}</td>
                <td className="px-4 py-2 text-zinc-600">
                  {a.kind === "bulk" ? a.quantity : (a.serial_number ?? "—")}
                </td>
                <td className="px-4 py-2 text-zinc-600">
                  {a.models?.name ?? "—"}
                </td>
                <td className="px-4 py-2 text-zinc-600">
                  {a.locations?.name ?? "—"}
                </td>
                <td className="px-4 py-2 text-zinc-600">{a.status}</td>
                <td className="px-4 py-2 text-right">
                  <div className="flex justify-end gap-2">
                    <Link
                      href={`/inv/assets/${a.id}`}
                      className="text-zinc-500 hover:text-zinc-900"
                    >
                      View
                    </Link>
                    <form action={deleteAsset}>
                      <input type="hidden" name="id" value={a.id} />
                      <button className="text-zinc-500 hover:text-red-600">
                        Delete
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-6 text-center text-zinc-500">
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
