import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import StatusBadge from "@/components/status-badge";

export default async function KitsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createServerClient();
  const [{ data: kits }, { data: children }] = await Promise.all([
    supabase.from("assets").select("*").eq("kind", "kit").order("asset_tag"),
    supabase
      .from("assets")
      .select("parent_kit_id")
      .not("parent_kit_id", "is", null),
  ]);

  const kitCounts = new Map<string, number>();
  for (const child of children ?? []) {
    if (!child.parent_kit_id) continue;
    kitCounts.set(
      child.parent_kit_id,
      (kitCounts.get(child.parent_kit_id) ?? 0) + 1,
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="section-label">Inventory</p>
          <h1 className="page-title mt-1">Kits</h1>
          <p className="muted mt-1">
            {kits?.length ?? 0} {kits?.length === 1 ? "kit" : "kits"}
          </p>
        </div>
        <Link href="/inv/assets/new?kind=kit" className="btn-primary">
          New kit
        </Link>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="card-flush">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="border-b border-line bg-page">
              <tr>
                <th className="th">Tag</th>
                <th className="th">Name</th>
                <th className="th">Status</th>
                <th className="th">Contents</th>
              </tr>
            </thead>
            <tbody className="row-divide">
              {(kits ?? []).map((kit) => (
                <tr key={kit.id} className="relative transition-colors hover:bg-soft/70">
                  <td className="td font-mono text-xs text-muted">
                    <Link
                      href={`/inv/assets/${kit.id}`}
                      aria-label={`Open ${kit.name ?? kit.asset_tag ?? "kit"}`}
                      className="absolute inset-0 rounded-sm focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-inset focus-visible:outline-none"
                    />
                    {kit.asset_tag ?? "—"}
                  </td>
                  <td className="td font-medium text-ink">
                    {kit.name ?? "—"}
                  </td>
                  <td className="td">
                    <StatusBadge status={kit.status} />
                  </td>
                  <td className="td">
                    {kitCounts.get(kit.id) ?? 0} items
                  </td>
                </tr>
              ))}
              {(kits ?? []).length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center">
                    <p className="text-sm font-medium text-ink">No kits yet</p>
                    <p className="muted mt-1">
                      Create one from{" "}
                      <Link href="/inv/assets/new" className="text-brand">
                        Assets
                      </Link>{" "}
                      with kind “kit”.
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
