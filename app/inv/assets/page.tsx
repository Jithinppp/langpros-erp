import EmptyState from "@/components/empty-state";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { exactLike } from "@/lib/validate";
import { matchesExact } from "@/lib/asset-search";
import StatusBadge from "@/components/status-badge";
import AssetCsv from "@/components/asset-csv";
import AssetFilterBar from "@/components/asset-filter-bar";
import { assetFiltersHref, type AssetFilters } from "@/lib/asset-filters";
import { locationFilter } from "@/lib/locations";
import { categoryScope } from "@/lib/categories";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { isLowStock } from "@/lib/stock";
import { PlusIcon } from "@/components/icons";
import {
  ASSET_KINDS,
  ASSET_STATUSES,
  type Asset,
  type AssetKind,
  type AssetStatus,
} from "@/lib/types";

// The CSV import walks rows one at a time; give hosted runners the headroom
// to finish a full file (the import is resumable, but one pass is nicer).
export const maxDuration = 300;

type AssetRow = Asset & {
  models: { name: string | null } | null;
  locations: { name: string | null } | null;
  parent: { name: string | null; asset_tag: string | null } | null;
};

type KitChild = Pick<
  Asset,
  "id" | "parent_kit_id" | "asset_tag" | "name" | "kind"
>;

const SELECT =
  "*, models(name), locations(name), parent:assets!parent_kit_id(name, asset_tag)";

function contentsLabel(kids: KitChild[]): string {
  if (kids.length === 0) return "Empty kit";
  const names = kids.slice(0, 3).map((kid) => kid.name ?? kid.asset_tag ?? "Item");
  return `${names.join(", ")}${kids.length > 3 ? ` +${kids.length - 3}` : ""}`;
}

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
  // Low stock is a bulk-only view; a type filter would only empty it.
  const activeKind = low ? undefined : kind;

  const { data: locationData } = await supabase
    .from("locations")
    .select("id, name, parent_id");
  const locations = locationFilter(locationData ?? []);
  const location =
    locationParam === "none" ||
    locations.options.some((option) => option.id === locationParam)
      ? locationParam
      : undefined;

  const { data: categoryData } = await supabase
    .from("categories")
    .select("id, parent_id, name")
    .order("name");
  const categories = categoryData ?? [];

  const { data: modelData } = await supabase
    .from("models")
    .select("id, name, make, category_id")
    .order("name");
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

  // One page of rows. The low-stock filter compares two columns, which
  // PostgREST cannot express, so that view keeps the full scan.
  const PAGE = 50;
  let rows: AssetRow[];
  let hasMore = false;
  let total: number | null = null;

  if (cleanQ && exact) {
    // shortcut: whole-token matching runs in JS over the filtered rows
    // (PostgREST cannot express it in an ilike filter); move to an RPC if
    // the inventory grows past a few thousand assets.
    const { data: all } = await fetchAllRows<AssetRow>((from, to) =>
      query.range(from, to),
    );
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
    const visible = low ? matched.filter(isLowStock) : matched;
    const from = (pageNumber - 1) * PAGE;
    rows = visible.slice(from, from + PAGE);
    hasMore = visible.length > from + PAGE;
    total = visible.length;
  } else {
    if (cleanQ) {
      // Model names are matched via their ids; PostgREST won't filter parents on a
      // joined column.
      const modelIds = models
        .filter((item) => item.name.toLowerCase().includes(cleanQ.toLowerCase()))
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
    } else {
      // Top level only: kit contents live with their kit (search still reaches them).
      query = query.is("parent_kit_id", null);
    }

    if (low) {
      const { data } = await fetchAllRows<AssetRow>((from, to) =>
        query.range(from, to),
      );
      rows = data.filter(isLowStock);
      total = rows.length;
    } else {
      const from = (pageNumber - 1) * PAGE;
      const { data, count } = await query.range(from, from + PAGE);
      const pageRows = (data ?? []) as unknown as AssetRow[];
      rows = pageRows.slice(0, PAGE);
      hasMore = pageRows.length > PAGE;
      total = count ?? rows.length;
    }
  }

  // A hit inside a kit is shown as its kit, not as a loose item.
  const matchedIn = new Map<string, string>();
  for (const row of rows) {
    if (row.parent_kit_id && !matchedIn.has(row.parent_kit_id)) {
      matchedIn.set(row.parent_kit_id, row.asset_tag ?? row.name ?? "item");
    }
  }

  const parentIds = activeKind ? [] : [...matchedIn.keys()];
  const parentKits =
    parentIds.length > 0
      ? (((await supabase.from("assets").select(SELECT).in("id", parentIds))
          .data as unknown as AssetRow[]) ?? [])
      : [];
  const parentIdsFound = new Set(parentKits.map((kit) => kit.id));

  if (parentKits.length > 0) {
    rows = [
      ...rows.filter(
        (row) => !row.parent_kit_id || !parentIdsFound.has(row.parent_kit_id),
      ),
      ...parentKits.filter(
        (kit) => !rows.some((row) => row.id === kit.id),
      ),
    ];
  }

  const kitIds = rows.filter((row) => row.kind === "kit").map((row) => row.id);
  const children =
    kitIds.length > 0
      ? (((await supabase
          .from("assets")
          .select("id, parent_kit_id, asset_tag, name, kind")
          .in("parent_kit_id", kitIds)
          .order("asset_tag")).data ?? []) as KitChild[])
      : [];

  const contents = new Map<string, KitChild[]>();
  for (const child of children) {
    if (!child.parent_kit_id) continue;
    const list = contents.get(child.parent_kit_id) ?? [];
    list.push(child);
    contents.set(child.parent_kit_id, list);
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Assets</h1>
        <p className="muted mt-1">
          {rows.length} {low ? "low-stock " : ""}
          {rows.length === 1 ? "item" : "items"}
          {q ? ` matching “${q}”` : ""}
          {!low && pageNumber > 1 ? ` · page ${pageNumber}` : ""}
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

      <section className="card-flush">
        <div className="p-5 sm:p-6">
          <AssetFilterBar
            key={assetFiltersHref(filter)}
            initial={filter}
            locations={locations.options}
            categories={categories}
            models={models}
            resultCount={q?.trim() ? (total ?? rows.length) : undefined}
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="border-b border-line">
              <tr>
                <th className="th">Tag</th>
                <th className="th">Name</th>
                <th className="th">Kind</th>
                <th className="th">Serial / Qty</th>
                <th className="th">Model</th>
                <th className="th">Location</th>
                <th className="th">Status</th>
              </tr>
            </thead>
            <tbody className="row-divide">
              {rows.map((asset) => (
                <tr
                  key={asset.id}
                  className="relative transition-colors hover:bg-soft/70"
                >
                  <td className="td font-mono text-xs text-muted">
                    <Link
                      href={areaLink(`/inv/assets/${asset.id}`)}
                      aria-label={`Open ${asset.name ?? asset.asset_tag ?? "asset"}`}
                      className="absolute inset-0 rounded-sm focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none focus-visible:ring-inset"
                    />
                    {asset.asset_tag ?? "—"}
                  </td>
                  <td className="td font-medium text-ink">
                    {asset.name ?? "—"}
                    {asset.kind === "kit" ? (
                      <span className="mt-0.5 block max-w-[34ch] truncate text-[11px] font-normal text-muted">
                        {contentsLabel(contents.get(asset.id) ?? [])}
                      </span>
                    ) : asset.parent ? (
                      <span className="mt-0.5 block text-[11px] font-normal text-muted">
                        In {asset.parent.name ?? asset.parent.asset_tag}
                      </span>
                    ) : null}
                    {matchedIn.has(asset.id) && (
                      <span className="mt-0.5 block text-[11px] font-normal text-brand">
                        Matched {matchedIn.get(asset.id)}
                      </span>
                    )}
                  </td>
                  <td className="td capitalize">{asset.kind}</td>
                  <td className="td">
                    {asset.kind === "bulk"
                      ? asset.quantity
                      : (asset.serial_number ?? "—")}
                  </td>
                  <td className="td">{asset.models?.name ?? "—"}</td>
                  <td className="td">{asset.locations?.name ?? "—"}</td>
                  <td className="td">
                    <StatusBadge status={asset.status} />
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-0">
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
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {!low && (pageNumber > 1 || hasMore) && (
          <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 sm:px-6">
            {pageNumber > 1 ? (
              <Link href={pageHref(pageNumber - 1)} className="btn-small">
                Previous
              </Link>
            ) : (
              <span />
            )}
            <span className="muted">Page {pageNumber}</span>
            {hasMore ? (
              <Link href={pageHref(pageNumber + 1)} className="btn-small">
                Next
              </Link>
            ) : (
              <span />
            )}
          </div>
        )}
      </section>
    </div>
  );
}
