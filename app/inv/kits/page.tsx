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
  const { data: kits } = await supabase
    .from("assets")
    .select("*")
    .eq("kind", "kit")
    .order("asset_tag");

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
        <Link href="/inv/assets/new" className="btn-primary">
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
                <th className="th" />
              </tr>
            </thead>
            <tbody className="row-divide">
              {(kits ?? []).map((kit) => (
                <tr key={kit.id} className="hover:bg-soft/70">
                  <td className="td font-mono text-xs text-muted">
                    {kit.asset_tag ?? "—"}
                  </td>
                  <td className="td font-medium text-ink">
                    {kit.name ?? "—"}
                  </td>
                  <td className="td">
                    <StatusBadge status={kit.status} />
                  </td>
                  <td className="td text-right">
                    <Link
                      href={`/inv/kits/${kit.id}`}
                      className="font-medium text-brand hover:text-brand-dark"
                    >
                      Manage
                    </Link>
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
