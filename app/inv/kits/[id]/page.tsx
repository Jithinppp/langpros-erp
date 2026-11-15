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
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string; error?: string }>;
}) {
  const { id } = await params;
  const { q, error } = await searchParams;
  const cleanQ = q?.trim().replace(/[,%()]/g, " ") || "";
  const supabase = await createServerClient();

  let availableQuery = supabase
    .from("assets")
    .select("*, models(name)")
    .neq("kind", "bulk")
    .is("parent_kit_id", null)
    .neq("id", id)
    .order("asset_tag")
    .limit(100);

  if (cleanQ) {
    availableQuery = availableQuery.or(
      `name.ilike.%${cleanQ}%,asset_tag.ilike.%${cleanQ}%,serial_number.ilike.%${cleanQ}%`,
    );
  }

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
    availableQuery,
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

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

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
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="card-title">Add items to kit</h2>
          <form action={`/inv/kits/${k.id}`} className="relative w-full sm:w-64">
            <input
              name="q"
              defaultValue={q ?? ""}
              placeholder="Filter by tag, name, serial"
              aria-label="Filter available items"
              className="w-full rounded-xl border border-line bg-white py-2 pr-3 pl-9 text-sm text-ink placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/15 focus:outline-none"
            />
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
            >
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
          </form>
        </div>

        {available.data?.length === 0 ? (
          <p className="muted py-4">
            {cleanQ
              ? `No standalone items matching “${q}”.`
              : "No standalone serialized items or kits available."}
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
            <div className="form-actions">
              <button className="btn-primary">Add selected</button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
