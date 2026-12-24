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
import { TrashIcon, CloseIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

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
      fetchAllRows<{ asset_id: string; assets: KitAsset | null }>((from, to) =>
        supabase
          .from("kit_items")
          .select(
            "asset_id, assets(id, asset_tag, name, kind, status, models(name, make))",
          )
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
  const currentItems = (contents ?? [])
    .map((row) => row.assets)
    .filter((asset): asset is KitAsset => Boolean(asset));
  const availableItems = ((available ?? []) as unknown as KitAsset[]).filter(
    (asset) => !assignedIds.has(asset.id),
  );

  const category = kit.categories as
    | { name: string | null; parent_id: string | null }
    | null;

  const modelLabel = (asset: KitAsset) =>
    [asset.models?.make, asset.models?.name].filter(Boolean).join(" ") || "—";

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="page-title mt-1">{kit.name}</h1>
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
            <Link href={areaLink("/inv/kits")} className="btn-ghost">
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
        <div className="mb-3 flex items-center justify-between gap-3">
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
          <div className="overflow-x-auto">
            <Table className="w-full min-w-[620px] text-sm">
              <TableHeader>
                <TableRow className="text-left">
                  <TableHead className="th">Asset</TableHead>
                  <TableHead className="th">Tag</TableHead>
                  <TableHead className="th">Model</TableHead>
                  <TableHead className="th">Status</TableHead>
                  <TableHead className="th">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="row-divide">
                {currentItems.map((asset) => (
                  <TableRow key={asset.id} className="relative">
                    <TableCell className="td font-medium text-ink">
                      <Link
                        href={areaLink(`/inv/assets/${asset.id}`)}
                        aria-label={`Open ${asset.name ?? asset.asset_tag ?? "asset"}`}
                        className="row-link"
                      />
                      <span className="block truncate">
                        {asset.name ?? "—"}
                      </span>
                    </TableCell>
                    <TableCell className="td font-mono text-xs text-muted">
                      {asset.asset_tag ?? "—"}
                    </TableCell>
                    <TableCell className="td truncate text-muted">
                      {modelLabel(asset)}
                    </TableCell>
                    <TableCell className="td">
                      <StatusBadge status={asset.status} />
                    </TableCell>
                    <TableCell className="td text-right">
                      <form
                        action={removeKitItem}
                        className="relative z-10 inline-flex"
                      >
                        <input type="hidden" name="kit_id" value={kit.id} />
                        <input type="hidden" name="asset_id" value={asset.id} />
                        <button
                          className="icon-action"
                          aria-label={`Remove ${asset.name ?? asset.asset_tag ?? "asset"} from kit`}
                          title="Remove from kit"
                        >
                          <CloseIcon />
                        </button>
                      </form>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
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
            <div className="overflow-x-auto">
              <Table className="w-full min-w-[620px] text-sm">
                <TableHeader>
                  <TableRow className="text-left">
                    <TableHead className="th w-12">
                      <span className="sr-only">Select</span>
                    </TableHead>
                    <TableHead className="th">Asset</TableHead>
                    <TableHead className="th">Tag</TableHead>
                    <TableHead className="th">Model</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="row-divide">
                  {availableItems.map((asset) => (
                    <TableRow key={asset.id}>
                      <TableCell className="td w-12">
                        <input
                          type="checkbox"
                          name="asset_id"
                          value={asset.id}
                          aria-label={`Select ${asset.name ?? asset.asset_tag ?? "asset"}`}
                          className="h-4 w-4 accent-brand"
                        />
                      </TableCell>
                      <TableCell className="td font-medium text-ink">
                        {asset.name ?? "—"}
                      </TableCell>
                      <TableCell className="td font-mono text-xs text-muted">
                        {asset.asset_tag ?? "—"}
                      </TableCell>
                      <TableCell className="td truncate text-muted">
                        {modelLabel(asset)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="form-actions justify-end">
              <Button>Add selected</Button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
