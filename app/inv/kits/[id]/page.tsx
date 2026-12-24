import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import StatusBadge from "@/components/status-badge";
import SearchBox from "@/components/search-box";
import ConfirmAction from "@/components/confirm-action";
import { addKitItems, removeKitItem, deleteKit } from "../actions";
import type { AssetStatus } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TrashIcon } from "@/components/icons";

type KitAsset = {
  id: string;
  asset_tag: string | null;
  name: string | null;
  kind: string;
  status: AssetStatus;
  models: { name: string | null; make: string | null } | null;
};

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

  const { data: kit } = await supabase
    .from("kits")
    .select("id, name, category_id, notes, categories(name, parent_id)")
    .eq("id", id)
    .maybeSingle();
  if (!kit) notFound();

  const [{ data: contents }, { data: assigned }, { data: available }] =
    await Promise.all([
      fetchAllRows<KitAsset>((from, to) =>
        supabase
          .from("kit_items")
          .select("asset_id, assets(id, asset_tag, name, kind, status, models(name, make))")
          .eq("kit_id", id)
          .order("asset_id")
          .range(from, to),
      ),
      fetchAllRows<{ asset_id: string }>((from, to) =>
        supabase
          .from("kit_items")
          .select("asset_id")
          .order("asset_id")
          .range(from, to),
      ),
      (() => {
        let query = supabase
          .from("assets")
          .select("id, asset_tag, name, kind, status, models(name, make)")
          .eq("kind", "serialized")
          .eq("status", "available")
          .is("deleted_at", null)
          .order("asset_tag")
          .limit(200);
        if (cleanQ) {
          query = query.or(
            `name.ilike.%${cleanQ}%,asset_tag.ilike.%${cleanQ}%,serial_number.ilike.%${cleanQ}%`,
          );
        }
        return query;
      })(),
    ]);

  const assignedIds = new Set((assigned ?? []).map((row) => row.asset_id));
  const currentItems = ((contents ?? []) as unknown as {
    asset_id: string;
    assets: KitAsset | null;
  }[])
    .filter((row) => row.assets)
    .map((row) => row.assets as KitAsset);
  const availableItems = ((available ?? []) as unknown as KitAsset[]).filter(
    (asset) => !assignedIds.has(asset.id),
  );

  const category = kit.categories as
    | { name: string | null; parent_id: string | null }
    | null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="page-title">{kit.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {category?.name && (
                <Badge variant="secondary" className="badge bg-page text-muted">
                  {category.name}
                </Badge>
              )}
              <Badge variant="secondary" className="badge bg-info-soft text-info">
                kit container
              </Badge>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href={areaLink("/inv/kits")} className="link-quiet">
              All kits
            </Link>
            <ConfirmAction
              action={deleteKit}
              hidden={{ kit_id: kit.id }}
              triggerLabel={`Delete ${kit.name}`}
              triggerClassName="icon-action icon-action-danger"
              trigger={<TrashIcon />}
              danger
              title={`Delete ${kit.name}?`}
              description="Removes the kit container. Its assets stay in inventory, and any project lines already created from it stay planned as individual assets."
              confirmLabel="Delete kit"
            />
          </div>
        </div>
      </div>

      <section className="card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="card-title">Assets in this kit</h2>
          <Badge variant="secondary" className="badge bg-page text-muted">
            {currentItems.length}
          </Badge>
        </div>

        {currentItems.length === 0 ? (
          <p className="muted py-4">
            This kit is empty. Add serialized assets below.
          </p>
        ) : (
          <ul className="row-divide">
            {currentItems.map((asset) => (
              <li
                key={asset.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="font-mono text-xs text-muted">
                    {asset.asset_tag ?? "—"}
                  </span>
                  <span className="truncate text-sm text-ink">
                    {asset.name ?? "—"}
                  </span>
                  {asset.models?.name && (
                    <span className="hidden truncate text-xs text-muted sm:inline">
                      {[asset.models.make, asset.models.name]
                        .filter(Boolean)
                        .join(" ")}
                    </span>
                  )}
                  <StatusBadge status={asset.status} />
                </div>
                <form action={removeKitItem}>
                  <input type="hidden" name="kit_id" value={kit.id} />
                  <input type="hidden" name="asset_id" value={asset.id} />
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
          <h2 className="card-title">Add assets to kit</h2>
          <SearchBox
            action={areaLink(`/inv/kits/${kit.id}`)}
            placeholder="Filter by tag, name, serial"
            label="Filter available assets"
            defaultValue={q ?? ""}
            className="w-full sm:w-64"
          />
        </div>

        {availableItems.length === 0 ? (
          <p className="muted py-4">
            {cleanQ
              ? `No standalone serialized assets matching “${q}”.`
              : "No standalone serialized assets available."}
          </p>
        ) : (
          <form action={addKitItems}>
            <input type="hidden" name="kit_id" value={kit.id} />
            <ul className="max-h-80 space-y-1 overflow-y-auto pr-1">
              {availableItems.map((asset) => (
                <li key={asset.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-soft">
                    <input
                      type="checkbox"
                      name="asset_id"
                      value={asset.id}
                      className="h-4 w-4 rounded border-soft-hover text-brand focus:ring-brand"
                    />
                    <span className="font-mono text-xs text-muted">
                      {asset.asset_tag ?? "—"}
                    </span>
                    <span className="text-ink">{asset.name ?? "—"}</span>
                    {asset.models?.name && (
                      <span className="hidden truncate text-xs text-muted sm:inline">
                        {[asset.models.make, asset.models.name]
                          .filter(Boolean)
                          .join(" ")}
                      </span>
                    )}
                  </label>
                </li>
              ))}
            </ul>
            <div className="form-actions">
              <Button>Add selected</Button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
