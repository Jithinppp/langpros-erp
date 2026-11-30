import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import StatusBadge from "@/components/status-badge";
import type { AssetStatus } from "@/lib/types";

// Kits, read-only: the tech opens the kit like any other asset — its
// detail page lists the contents.
export default async function TechKitsPage() {
  const supabase = await createServerClient();
  const [{ data: kits }, { data: children }] = await Promise.all([
    fetchAllRows<{
      id: string;
      asset_tag: string | null;
      name: string | null;
      status: AssetStatus;
    }>((from, to) =>
      supabase
        .from("assets")
        .select("id, asset_tag, name, status")
        .eq("kind", "kit")
        .order("asset_tag")
        .order("id")
        .range(from, to),
    ),
    fetchAllRows<{ parent_kit_id: string | null }>((from, to) =>
      supabase
        .from("assets")
        .select("parent_kit_id")
        .not("parent_kit_id", "is", null)
        .order("id")
        .range(from, to),
    ),
  ]);

  const kitCounts = new Map<string, number>();
  for (const child of children ?? []) {
    if (!child.parent_kit_id) continue;
    kitCounts.set(
      child.parent_kit_id,
      (kitCounts.get(child.parent_kit_id) ?? 0) + 1,
    );
  }

  type KitRow = {
    id: string;
    asset_tag: string | null;
    name: string | null;
    status: AssetStatus;
  };
  const rows = (kits ?? []) as KitRow[];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Gear</p>
        <h1 className="page-title mt-1">Kits</h1>
        <p className="muted mt-1">
          {rows.length} {rows.length === 1 ? "kit" : "kits"} · read-only
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="card">
          <p className="muted">No kits yet.</p>
        </div>
      ) : (
        <section className="card-flush">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr>
                  <th className="th">Tag</th>
                  <th className="th">Name</th>
                  <th className="th">Contents</th>
                  <th className="th">Status</th>
                </tr>
              </thead>
              <tbody className="row-divide">
                {rows.map((kit) => (
                  <tr key={kit.id} className="relative transition-colors hover:bg-soft/70">
                    <td className="td font-mono text-xs text-muted">
                      <Link
                        href={`/tech/assets/${kit.id}`}
                        aria-label={`Open ${kit.name ?? kit.asset_tag ?? "kit"}`}
                        className="absolute inset-0 rounded-sm focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none focus-visible:ring-inset"
                      />
                      {kit.asset_tag ?? "—"}
                    </td>
                    <td className="td font-medium text-ink">{kit.name ?? "—"}</td>
                    <td className="td text-muted">
                      {kitCounts.get(kit.id) ?? 0}
                    </td>
                    <td className="td">
                      <StatusBadge status={kit.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
