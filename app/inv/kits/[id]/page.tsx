import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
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
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          {k.name ?? k.asset_tag}
        </h1>
        <div className="flex items-center gap-3">
          <Link href="/inv/assets" className="text-sm text-slate-500 hover:text-brand">
            All assets
          </Link>
          <form action={dismantleKit}>
            <input type="hidden" name="kit_id" value={k.id} />
            <button className="rounded-md border border-red-200 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50">
              Dismantle
            </button>
          </form>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm p-4">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          Contents ({contents.data?.length ?? 0})
        </h2>
        {contents.data?.length === 0 ? (
          <p className="text-sm text-slate-500">This kit is empty.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {(contents.data as Asset[]).map((item) => (
              <li key={item.id} className="flex items-center justify-between py-2">
                <div>
                  <span className="font-mono text-xs text-slate-500">
                    {item.asset_tag}{" "}
                  </span>
                  <span className="text-slate-800">{item.name ?? "—"}</span>
                </div>
                <form action={removeFromKit}>
                  <input type="hidden" name="child_id" value={item.id} />
                  <input type="hidden" name="kit_id" value={k.id} />
                  <button className="text-xs text-slate-500 hover:text-red-600">
                    Remove
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm p-4">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          Add items to kit
        </h2>
        {available.data?.length === 0 ? (
          <p className="text-sm text-slate-500">
            No standalone serialized items or kits available.
          </p>
        ) : (
          <form action={assembleKit}>
            <input type="hidden" name="kit_id" value={k.id} />
            <ul className="max-h-72 space-y-1 overflow-y-auto">
              {(available.data as Asset[]).map((item) => (
                <li key={item.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="child_id" value={item.id} id={`c-${item.id}`} />
                  <label htmlFor={`c-${item.id}`} className="text-slate-800">
                    <span className="font-mono text-xs text-slate-500">
                      {item.asset_tag}{" "}
                    </span>
                    {item.name ?? "—"}{" "}
                    <span className="text-xs text-slate-400">({item.kind})</span>
                  </label>
                </li>
              ))}
            </ul>
            <button className="mt-3 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">
              Add selected
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
