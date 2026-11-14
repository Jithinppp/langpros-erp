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
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Kits
        </h1>
        <Link
          href="/inv/assets/new"
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
        >
          New kit
        </Link>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-200 text-left text-zinc-500">
            <tr>
              <th className="px-4 py-2 font-medium">Tag</th>
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2 font-medium"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {(kits ?? []).map((k) => (
              <tr key={k.id} className="hover:bg-zinc-50">
                <td className="px-4 py-2 font-mono text-xs text-zinc-600">
                  {k.asset_tag ?? "—"}
                </td>
                <td className="px-4 py-2 text-zinc-900">{k.name ?? "—"}</td>
                <td className="px-4 py-2 text-zinc-600">{k.status}</td>
                <td className="px-4 py-2 text-right">
                  <Link
                    href={`/inv/kits/${k.id}`}
                    className="text-zinc-500 hover:text-zinc-900"
                  >
                    Manage
                  </Link>
                </td>
              </tr>
            ))}
            {(kits ?? []).length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-zinc-500">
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
