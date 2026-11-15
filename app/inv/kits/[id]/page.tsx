import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import StatusBadge from "@/components/status-badge";
import { assembleKit, removeFromKit, dismantleKit } from "../actions";
import ConfirmAction from "@/components/confirm-action";
import type { Asset } from "@/lib/types";

type KitAsset = Asset & { models: { name: string | null } | null };

export default async function KitDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerClient();

  const [kit, contents, available] = await Promise.all([
    supabase
      .from("assets")
      .select("*, models(name)")
      .eq("id", id)
      .single(),
    supabase
      .from("assets")
      .select("*, models(name)")
      .eq("parent_kit_id", id)
      .order("asset_tag"),
    supabase
      .from("assets")
      .select("*, models(name)")
      .neq("kind", "bulk")
      .is("parent_kit_id", null)
      .neq("id", id)
      .order("asset_tag"),
  ]);

  if (!kit.data || kit.data.kind !== "kit") notFound();
  const k = kit.data as KitAsset;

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
                <span className="badge bg-page font-mono text-muted">
                  {k.asset_tag}
                </span>
              )}
              <StatusBadge status={k.status} />
              {k.models?.name && (
                <span className="badge bg-page text-muted">
                  {k.models.name}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={`/inv/assets/${k.id}?edit=1`}
              className="inline-flex min-h-9 items-center rounded-[10px] border border-line bg-white px-3 text-[13px] font-medium text-ink transition-colors hover:bg-page"
            >
              Edit
            </Link>
            <Link href="/inv/assets" className="link-quiet">
              All assets
            </Link>
            <ConfirmAction
              action={dismantleKit}
              hidden={{ kit_id: k.id }}
              trigger="Dismantle"
              triggerClassName="inline-flex min-h-9 items-center rounded-[10px] border border-line bg-white px-3 text-[13px] font-medium text-ink transition-colors hover:bg-page"
              title={`Dismantle ${k.name ?? k.asset_tag}?`}
              description="Every item returns to standalone stock. The kit stays and remains available."
              confirmLabel="Dismantle"
              danger={false}
            />
          </div>
        </div>
      </div>

      <section className="card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="card-title">Contents</h2>
          <span className="badge bg-page text-muted">
            {contents.data?.length ?? 0}
          </span>
        </div>

        {contents.data?.length === 0 ? (
          <p className="muted py-4">This kit is empty.</p>
        ) : (
          <ul className="row-divide">
            {(contents.data as KitAsset[]).map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="font-mono text-xs text-muted">
                    {item.asset_tag}
                  </span>
                  <span className="truncate text-sm text-ink">
                    {item.name ?? "—"}
                  </span>
                  {item.models?.name && (
                    <span className="hidden truncate text-xs text-muted sm:inline">
                      {item.models.name}
                    </span>
                  )}
                  <span className="badge bg-page capitalize text-muted">
                    {item.kind}
                  </span>
                </div>
                <form action={removeFromKit}>
                  <input type="hidden" name="child_id" value={item.id} />
                  <input type="hidden" name="kit_id" value={k.id} />
                  <button className="text-xs font-medium text-muted transition-colors hover:text-red-600">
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
              {(available.data as KitAsset[]).map((item) => (
                <li key={item.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-soft">
                    <input
                      type="checkbox"
                      name="child_id"
                      value={item.id}
                      className="h-4 w-4 rounded border-[#9497a9] text-brand focus:ring-brand"
                    />
                    <span className="font-mono text-xs text-muted">
                      {item.asset_tag}
                    </span>
                    <span className="text-ink">{item.name ?? "—"}</span>
                    {item.models?.name && (
                      <span className="hidden truncate text-xs text-muted sm:inline">
                        {item.models.name}
                      </span>
                    )}
                    <span className="ml-auto badge bg-page capitalize text-muted">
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
