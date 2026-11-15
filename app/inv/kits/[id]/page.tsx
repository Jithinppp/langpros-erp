import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import StatusBadge from "@/components/status-badge";
import { assembleKit, removeFromKit, dismantleKit } from "../actions";
import type { Asset } from "@/lib/types";

export default async function KitDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerClient();

  const [kit, contents, available] = await Promise.all([
    supabase.from("assets").select("*").eq("id", id).single(),
    supabase
      .from("assets")
      .select("*")
      .eq("parent_kit_id", id)
      .order("asset_tag"),
    supabase
      .from("assets")
      .select("*")
      .neq("kind", "bulk")
      .is("parent_kit_id", null)
      .neq("id", id)
      .order("asset_tag"),
  ]);

  if (!kit.data || kit.data.kind !== "kit") notFound();
  const k = kit.data;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/inv/kits" className="link-quiet">
          ← Kits
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="page-title">{k.name ?? k.asset_tag}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {k.asset_tag && (
                <span className="badge bg-slate-100 font-mono text-slate-600">
                  {k.asset_tag}
                </span>
              )}
              <StatusBadge status={k.status} />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/inv/assets" className="link-quiet">
              All assets
            </Link>
            <form action={dismantleKit}>
              <input type="hidden" name="kit_id" value={k.id} />
              <button className="rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50">
                Dismantle
              </button>
            </form>
          </div>
        </div>
      </div>

      <section className="card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="card-title">Contents</h2>
          <span className="badge bg-slate-100 text-slate-600">
            {contents.data?.length ?? 0}
          </span>
        </div>

        {contents.data?.length === 0 ? (
          <p className="muted py-4">This kit is empty.</p>
        ) : (
          <ul className="row-divide">
            {(contents.data as Asset[]).map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="font-mono text-xs text-slate-400">
                    {item.asset_tag}
                  </span>
                  <span className="truncate text-sm text-ink">
                    {item.name ?? "—"}
                  </span>
                  <span className="badge bg-slate-100 capitalize text-slate-500">
                    {item.kind}
                  </span>
                </div>
                <form action={removeFromKit}>
                  <input type="hidden" name="child_id" value={item.id} />
                  <input type="hidden" name="kit_id" value={k.id} />
                  <button className="text-xs font-medium text-slate-400 transition-colors hover:text-red-600">
                    Remove
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2 className="card-title mb-3">Add items to kit</h2>

        {available.data?.length === 0 ? (
          <p className="muted py-4">
            No standalone serialized items or kits available.
          </p>
        ) : (
          <form action={assembleKit}>
            <input type="hidden" name="kit_id" value={k.id} />
            <ul className="max-h-80 space-y-1 overflow-y-auto pr-1">
              {(available.data as Asset[]).map((item) => (
                <li key={item.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors hover:bg-slate-50">
                    <input
                      type="checkbox"
                      name="child_id"
                      value={item.id}
                      className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand"
                    />
                    <span className="font-mono text-xs text-slate-400">
                      {item.asset_tag}
                    </span>
                    <span className="text-ink">{item.name ?? "—"}</span>
                    <span className="ml-auto badge bg-slate-100 capitalize text-slate-500">
                      {item.kind}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <button className="btn-primary mt-4">Add selected</button>
          </form>
        )}
      </section>
    </div>
  );
}
