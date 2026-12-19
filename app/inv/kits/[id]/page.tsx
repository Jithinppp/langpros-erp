import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import StatusBadge from "@/components/status-badge";
import { assembleKit, removeFromKit, dismantleKit } from "../actions";
import ConfirmAction from "@/components/confirm-action";
import SearchBox from "@/components/search-box";
import type { Asset } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type KitAsset = Asset & { models: { name: string | null } | null };

export default async function KitDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { id } = await params;
  const { q } = await searchParams;
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const cleanQ = q?.trim().replace(/[,%()]/g, " ") || "";
  const supabase = await createServerClient();

  let availableQuery = supabase
    .from("assets")
    .select("*, models(name)")
    .neq("kind", "bulk")
    .eq("status", "available")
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
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="page-title">{k.name ?? k.asset_tag}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {k.asset_tag && (
                <Badge variant="secondary" className="badge bg-page font-mono text-muted">
                  {k.asset_tag}
                </Badge>
              )}
              <StatusBadge status={k.status} />
              {k.models?.name && (
                <Badge variant="secondary" className="badge bg-page text-muted">
                  {k.models.name}
                </Badge>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={areaLink(`/inv/assets/${k.id}?edit=1`)}
              className="btn-ghost"
            >
              Edit
            </Link>
            <Link href={areaLink("/inv/assets")} className="link-quiet">
              All assets
            </Link>
            <ConfirmAction
              action={dismantleKit}
              hidden={{ kit_id: k.id }}
              triggerLabel="Dismantle kit"
              trigger="Dismantle"
              triggerClassName="btn-ghost"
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
          <Badge variant="secondary" className="badge bg-page text-muted">
            {contents.data?.length ?? 0}
          </Badge>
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
                  <Badge variant="secondary" className="badge bg-page capitalize text-muted">
                    {item.kind}
                  </Badge>
                </div>
                <form action={removeFromKit}>
                  <input type="hidden" name="child_id" value={item.id} />
                  <input type="hidden" name="kit_id" value={k.id} />
                  <button className="inline-flex min-h-6 items-center rounded px-1 text-xs font-medium text-muted transition-colors hover:text-negative">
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
          <SearchBox
            action={areaLink(`/inv/kits/${k.id}`)}
            placeholder="Filter by tag, name, serial"
            label="Filter available items"
            defaultValue={q ?? ""}
            className="w-full sm:w-64"
          />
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
                    <Badge variant="secondary" className="ml-auto badge bg-page capitalize text-muted">
                      {item.kind}
                    </Badge>
                  </label>
                </li>
              ))}
            </ul>
            <div className="form-actions">
              <Button className="btn-primary">Add selected</Button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
