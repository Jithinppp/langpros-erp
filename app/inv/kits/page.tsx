import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";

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
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Kits
        </h1>
        <Link
          href="/inv/assets/new"
          className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark"
        >
          New kit
        </Link>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 text-left text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">Tag</th>
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2 font-medium"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(kits ?? []).map((k) => (
              <tr key={k.id} className="hover:bg-slate-50">
                <td className="px-4 py-2 font-mono text-xs text-slate-600">
                  {k.asset_tag ?? "—"}
                </td>
                <td className="px-4 py-2 text-slate-900">{k.name ?? "—"}</td>
                <td className="px-4 py-2 text-slate-600">{k.status}</td>
                <td className="px-4 py-2 text-right">
                  <Link
                    href={`/inv/kits/${k.id}`}
                    className="text-slate-500 hover:text-brand"
                  >
                    Manage
                  </Link>
                </td>
              </tr>
            ))}
            {(kits ?? []).length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                  No kits yet. Create one from Assets (kind = kit).
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
