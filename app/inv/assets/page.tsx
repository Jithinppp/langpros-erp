import EmptyState from "@/components/empty-state";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { exactLike } from "@/lib/validate";
import { matchesExact } from "@/lib/asset-search";
import AssetCsv from "@/components/asset-csv";
import AssetTableRows from "@/components/asset-table";
import AssetFilterBar from "@/components/asset-filter-bar";
import { toAssetListItems, type AssetListNote, type AssetListRow } from "@/lib/asset-grouping";
import { assetFiltersHref, type AssetFilters } from "@/lib/asset-filters";
import { locationFilter } from "@/lib/locations";
import { categoryScope } from "@/lib/categories";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { isLowStock } from "@/lib/stock";
import { PlusIcon } from "@/components/icons";
import Pagination from "@/components/pagination";
import {
  ASSET_KINDS,
  ASSET_STATUSES,
  type Asset,
  type AssetKind,
  type AssetStatus,
} from "@/lib/types";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

// The CSV import walks rows one at a time; give hosted runners the headroom
// to finish a full file (the import is resumable, but one pass is nicer).
export const maxDuration = 300;

type AssetRow = Asset & {
  models: { name: string | null; make: string | null } | null;
  locations: { name: string | null } | null;
};

const SELECT = "*, models(name, make), locations(name)";

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{
    kind?: string;
    status?: string;
    low?: string;
    location?: string;
    q?: string;
    exact?: string;
    category?: string;
    model?: string;
    page?: string;
  }>;
}) {
  const {
    kind: kindParam,
    status: statusParam,
    low: lowParam,
    location: locationParam,
    q,
    exact: exactParam,
    category: categoryParam,
    model: modelParam,
    page: pageParam,
  } = await searchParams;
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const pageNumber = Math.max(1, Math.floor(Number(pageParam)) || 1);
  const supabase = await createServerClient();

  const low = lowParam === "1";
  const exact = exactParam === "1";
  const kind = ASSET_KINDS.includes(kindParam as AssetKind)
    ? (kindParam as AssetKind)
    : undefined;
  const status = ASSET_STATUSES.includes(statusParam as AssetStatus)
    ? (statusParam as AssetStatus)
    : undefined;
  const [{ data: locationData }, { data: categoryData }, { data: modelData }] =
    await Promise.all([
      supabase
        .from("locations")
        .select("id, name, parent_id")
        .is("deleted_at", null),
      supabase
        .from("categories")
        .select("id, parent_id, name")
        .is("deleted_at", null)
        .order("name"),
      supabase
        .from("models")
        .select("id, name, make, category_id")
        .is("deleted_at", null)
        .order("name"),
    ]);

  const locations = locationFilter(locationData ?? []);
  const location =
    locationParam === "none" ||
    locations.options.some((option) => option.id === locationParam)
      ? locationParam
      : undefined;

  const categories = categoryData ?? [];
  const models = modelData ?? [];

  const category = categories.some((cat) => cat.id === categoryParam)
    ? categoryParam
    : undefined;
  const model = models.some((item) => item.id === modelParam)
    ? modelParam
    : undefined;

  const filter: AssetFilters = {
    kind,
    status,
    low,
    location,
    q,
    exact,
    category,
    model,
  };
  const hasFilters = Boolean(
    q?.trim() || exact || kind || status || low || location || category || model,
  );
  const pageHref = (page: number) => {
    const base = assetFiltersHref({ ...filter, page: undefined } as AssetFilters);
    return areaLink(`${base}${base.includes("?") ? "&" : "?"}page=${page}`);
  };

  let query = supabase
    .from("assets")
    .select(SELECT, { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id");

  const cleanQ = q?.trim().replace(/[,%()]/g, " ") || "";
  const exactTag = q?.trim() ?? "";

  // A handheld scanner gun types the asset tag + Enter. An exact tag match
  // jumps straight to that asset's detail page instead of a search list.
  if (exactTag) {
    const { data: hits } = await supabase
      .from("assets")
      .select("id, asset_tag")
      .ilike("asset_tag", exactLike(exactTag));
    const hit = (hits ?? [])[0];
    if (hit) redirect(areaLink(`/inv/assets/${hit.id}`));
  }

  if (low) query = query.eq("kind", "bulk");
  else if (kind) query = query.eq("kind", kind);
  if (status) query = query.eq("status", status);
  if (location === "none") query = query.is("location_id", null);
  else if (location) query = query.in("location_id", locations.ids(location));

  // A category filter covers its subcategories: scope to every model filed
  // under the branch, then match assets on those models.
  if (category) {
    const scope = categoryScope(categories, category);
    const modelIds = models
      .filter((item) => item.category_id && scope.includes(item.category_id))
      .map((item) => item.id);
    query = query.in(
      "model_id",
      modelIds.length > 0
        ? modelIds
        : ["00000000-0000-0000-0000-000000000000"],
    );
  }
  if (model) query = query.eq("model_id", model);

  // Fetch the filtered rows before grouping: serialized units of one model
  // can sit on different database pages and must fold into one display row.
  const PAGE = 50;
  const [kitMembershipResult, assetRowsResult] = await Promise.all([
    supabase.from("kit_items").select("asset_id, kits(id, name)"),
    cleanQ && exact
      ? fetchAllRows<AssetRow>((from, to) => query.range(from, to))
      : (async () => {
          if (cleanQ) {
            // Model names are matched via their ids; PostgREST won't filter
            // parents on a joined column.
            const modelIds = models
              .filter((item) =>
                item.name.toLowerCase().includes(cleanQ.toLowerCase()),
              )
              .map((item) => item.id);

            query = query.or(
              [
                `name.ilike.%${cleanQ}%`,
                `asset_tag.ilike.%${cleanQ}%`,
                `serial_number.ilike.%${cleanQ}%`,
                ...(modelIds.length > 0
                  ? [`model_id.in.(${modelIds.join(",")})`]
                  : []),
              ].join(","),
            );
          }
          return fetchAllRows<AssetRow>((from, to) => query.range(from, to));
        })(),
  ]);
  const kitByAsset = new Map<string, { id: string; name: string }>();
  for (const row of (kitMembershipResult.data ?? []) as unknown as {
    asset_id: string;
    kits: { id: string; name: string } | null;
  }[]) {
    if (row.kits) kitByAsset.set(row.asset_id, row.kits);
  }
  const { data } = assetRowsResult;
  let rows: AssetRow[] = low ? (data ?? []).filter(isLowStock) : (data ?? []);

  if (cleanQ && exact) {
    // shortcut: whole-token matching runs in JS over the filtered rows
    // (PostgREST cannot express it in an ilike filter); move to an RPC if
    // the inventory grows past a few thousand assets.
    const all = data ?? [];
    const exactModelIds = models
      .filter((item) => matchesExact(item.name, cleanQ))
      .map((item) => item.id);
    const matched = all.filter(
      (asset) =>
        matchesExact(asset.name ?? "", cleanQ) ||
        matchesExact(asset.asset_tag ?? "", cleanQ) ||
        matchesExact(asset.serial_number ?? "", cleanQ) ||
        (asset.model_id != null && exactModelIds.includes(asset.model_id)),
    );
    rows = low ? matched.filter(isLowStock) : matched;
  }

  const toRow = (asset: AssetRow): AssetListRow => {
    const notes: AssetListNote[] = [];
    const kit = kitByAsset.get(asset.id);
    if (kit) {
      notes.push({ text: `In kit ${kit.name}` });
    }
    return {
      id: asset.id,
      tag: asset.asset_tag,
      name: asset.name,
      kind: asset.kind,
      serialOrQty:
        asset.kind === "bulk"
          ? String(asset.quantity)
          : (asset.serial_number ?? "—"),
      model: asset.models?.name ?? null,
      location: asset.locations?.name ?? null,
      status: asset.status,
      href: areaLink(`/inv/assets/${asset.id}`),
      notes,
    };
  };
  const allItems = toAssetListItems(rows, toRow);
  const pages = Math.max(1, Math.ceil(allItems.length / PAGE));
  const currentPage = Math.min(Math.max(pageNumber, 1), pages);
  const visibleItems = low
    ? allItems
    : allItems.slice((currentPage - 1) * PAGE, currentPage * PAGE);
  const total = rows.length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title mt-1">Assets</h1>
        <p className="muted mt-1">
          {low
            ? "Bulk stock at or below its minimum."
            : "Tagged units, kits and bulk stock across the inventory."}
        </p>
      </div>

      <AssetCsv
        action={
          <Link href={areaLink("/inv/assets/new")} className="btn-primary">
            <PlusIcon />
            New asset
          </Link>
        }
      />

      <section className="card">
        <div className="mb-3">
          <AssetFilterBar
            key={assetFiltersHref(filter)}
            initial={filter}
            locations={locations.options}
            categories={categories}
            models={models}
            resultCount={total}
          />
        </div>

        <div className="overflow-x-auto">
          <Table className="w-full min-w-[760px] text-sm">
            <TableHeader className="border-b border-line">
              <TableRow>
                <TableHead className="th">Name</TableHead>
                <TableHead className="th w-36">Tag</TableHead>
                <TableHead className="th">Kind</TableHead>
                <TableHead className="th">Serial / Qty</TableHead>
                <TableHead className="th">Location</TableHead>
                <TableHead className="th">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="row-divide">
              <AssetTableRows items={visibleItems} />
              {visibleItems.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="p-0">
                    <EmptyState
                      title={
                        hasFilters
                          ? "Nothing matches these filters"
                          : "No assets yet"
                      }
                      hint={
                        hasFilters
                          ? "Try a different search."
                          : "Add an asset to get started."
                      }
                      action={
                        hasFilters ? (
                          <Link
                            href={areaLink("/inv/assets")}
                            className="btn-small"
                          >
                            Clear filters
                          </Link>
                        ) : (
                          <Link
                            href={areaLink("/inv/assets/new")}
                            className="btn-small"
                          >
                            Add an asset
                          </Link>
                        )
                      }
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {!low && (
          <Pagination
            page={currentPage}
            pages={pages}
            href={pageHref}
            className="mt-3 flex items-center justify-between gap-3"
          />
        )}
      </section>
    </div>
  );
}
