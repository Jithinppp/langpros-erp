import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import StatusBadge from "@/components/status-badge";
import SearchBox from "@/components/search-box";
import ConfirmAction from "@/components/confirm-action";
import { removeKitItem, deleteKit } from "../actions";
import type { AssetStatus } from "@/lib/types";
import { TrashIcon, CloseIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import KitAddAssetsTable, {
  type KitAssetGroup,
} from "@/components/kit-add-assets-table";
import KitBulkRemove from "@/components/kit-bulk-remove";
import GearSelectAll from "@/components/gear-select-all";
import Pagination from "@/components/pagination";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";

type KitAsset = {
  id: string;
  model_id: string | null;
  asset_tag: string | null;
  name: string | null;
  kind: string;
  status: AssetStatus;
  models: { name: string | null; make: string | null } | null;
};

const KIT_ADD_PAGE_SIZE = 20;

export default async function KitDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { id } = await params;
  const { q, page } = await searchParams;
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const cleanQ = q?.trim().replace(/[,%()]/g, " ") || "";
  const supabase = await createServerClient();

  const { data: kit } = await supabase
    .from("kits")
    .select("id, code, name, category_id, notes, categories(name, parent_id)")
    .is("deleted_at", null)
    .eq("id", id)
    .maybeSingle();
  if (!kit) notFound();

  const loadAvailable = (from: number, to: number) => {
    let query = supabase
      .from("assets")
      .select(
        "id, model_id, asset_tag, name, kind, status, models(name, make)",
      )
      .eq("kind", "serialized")
      .eq("status", "available")
      .is("deleted_at", null);
    if (cleanQ) {
      query = query.or(
        `name.ilike.%${cleanQ}%,asset_tag.ilike.%${cleanQ}%,serial_number.ilike.%${cleanQ}%`,
      );
    }
    return query.order("asset_tag").order("id").range(from, to);
  };

  const [{ data: contents }, { data: assigned }, { data: available }] =
    await Promise.all([
      fetchAllRows<{ asset_id: string; assets: KitAsset | null }>((from, to) =>
        supabase
          .from("kit_items")
          .select(
            "asset_id, assets(id, model_id, asset_tag, name, kind, status, models(name, make))",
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
      fetchAllRows<KitAsset>(loadAvailable),
    ]);

  const assignedIds = new Set((assigned ?? []).map((row) => row.asset_id));
  const currentItems = (contents ?? [])
    .map((row) => row.assets)
    .filter((asset): asset is KitAsset => Boolean(asset));
  const availableItems = ((available ?? []) as KitAsset[]).filter(
    (asset) => !assignedIds.has(asset.id),
  );

  // Group standalone serialized assets by model, like the project Add gear
  // serialized list, and expose each model's free assets when expanded.
  const groupMap = new Map<string, KitAssetGroup>();
  for (const asset of availableItems) {
    const key = asset.model_id ?? "__none__";
    let group = groupMap.get(key);
    if (!group) {
      group = {
        key,
        modelId: asset.model_id,
        label:
          asset.models?.name ?? asset.name ?? asset.asset_tag ?? "Serialized asset",
        make: asset.models?.make ?? null,
        free: 0,
        children: [],
      };
      groupMap.set(key, group);
    }
    group.free += 1;
    group.children.push({
      id: asset.id,
      label:
        [asset.asset_tag, asset.name ?? asset.models?.name]
          .filter(Boolean)
          .join(" · ") || "Serialized asset",
    });
  }
  const allGroups = [...groupMap.values()].sort(
    (a, b) => a.label.localeCompare(b.label) || a.key.localeCompare(b.key),
  );
  const pages = Math.max(1, Math.ceil(allGroups.length / KIT_ADD_PAGE_SIZE));
  const requestedPage = Math.max(1, Math.floor(Number(page)) || 1);
  const currentPage = Math.min(requestedPage, pages);
  const assetGroups = allGroups.slice(
    (currentPage - 1) * KIT_ADD_PAGE_SIZE,
    currentPage * KIT_ADD_PAGE_SIZE,
  );
  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (target > 1) params.set("page", String(target));
    const query = params.toString();
    return areaLink(`/inv/kits/${kit.id}${query ? `?${query}` : ""}`);
  };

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
              <Badge variant="secondary" className="badge bg-page font-mono text-muted">
                {kit.code}
              </Badge>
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
          <div className="flex flex-wrap items-center gap-2">
            <Link href={areaLink("/inv/kits")} className="btn-ghost">
              All kits
            </Link>
            <Link
              href={areaLink(`/inv/kits/${kit.id}/label?format=qr`)}
              target="_blank"
              className="btn-ghost"
            >
              QR label
            </Link>
            <Link
              href={areaLink(`/inv/kits/${kit.id}/label?format=barcode`)}
              target="_blank"
              className="btn-ghost"
            >
              Barcode label
            </Link>
            <ConfirmAction
              action={deleteKit}
              hidden={{ kit_id: kit.id }}
              triggerLabel={`Archive ${kit.name}`}
              triggerClassName="icon-action icon-action-danger"
              trigger={<TrashIcon />}
              danger
              title={`Archive ${kit.name}?`}
              description="Archives the kit container. Its assets stay in inventory, and any project lines already created from it stay planned as individual assets."
              confirmLabel="Archive kit"
            />
          </div>
        </div>
      </div>

      <section className="card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="card-title">Assets in this kit</h2>
            <Badge variant="secondary" className="badge bg-page text-muted">
              {currentItems.length}
            </Badge>
          </div>
          {currentItems.length > 0 && (
            <KitBulkRemove key={currentItems.length} kitId={kit.id} />
          )}
        </div>

        {currentItems.length === 0 ? (
          <p className="muted py-4">
            This kit is empty. Add serialized assets below.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full min-w-[680px] text-sm">
              <TableHeader>
                <TableRow className="text-left">
                  <TableHead className="th w-10">
                    <GearSelectAll
                      key={currentItems.length}
                      formId="kit-bulk-remove-form"
                      inputName="asset_ids"
                    />
                  </TableHead>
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
                    <TableCell className="td w-10">
                      <input
                        type="checkbox"
                        name="asset_ids"
                        value={asset.id}
                        form="kit-bulk-remove-form"
                        aria-label={`Select ${asset.name ?? asset.asset_tag ?? "asset"}`}
                        className="h-4 w-4 accent-brand"
                      />
                    </TableCell>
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

        {assetGroups.length === 0 ? (
          <p className="muted py-4">
            {cleanQ
              ? `No standalone serialized assets matching “${q}”.`
              : "No standalone serialized assets available."}
          </p>
        ) : (
          <>
            <KitAddAssetsTable kitId={kit.id} groups={assetGroups} />
            <Pagination
              page={currentPage}
              pages={pages}
              href={pageHref}
              className="mt-4 flex items-center justify-between gap-3"
            />
          </>
        )}
      </section>
    </div>
  );
}
