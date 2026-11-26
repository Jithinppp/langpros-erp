import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import StatusBadge from "@/components/status-badge";
import AssetCsv from "@/components/asset-csv";
import SearchBox from "@/components/search-box";
import AssetLocationFilter from "@/components/asset-location-filter";
import { locationFilter } from "@/lib/locations";
import { isLowStock } from "@/lib/stock";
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

const KINDS: { value: AssetKind | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "serialized", label: "Serialized" },
  { value: "bulk", label: "Bulk" },
  { value: "kit", label: "Kits" },
];

const STATUSES: { value: AssetStatus | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "available", label: "Available" },
  { value: "checked_out", label: "Checked out" },
  { value: "in_repair", label: "In repair" },
  { value: "retired", label: "Retired" },
];

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{
    kind?: string;
    status?: string;
    low?: string;
    location?: string;
    q?: string;
    error?: string;
    deleted?: string;
    lines?: string;
  }>;
}) {
  const {
    kind: kindParam,
    status: statusParam,
    low: lowParam,
    location: locationParam,
    q,
    error,
    deleted,
    lines,
  } = await searchParams;
  const supabase = await createServerClient();

  const low = lowParam === "1";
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

  const filter = { kind, status, low, location, q };
  const filterHref = (next: Partial<typeof filter>) => {
    const merged = { ...filter, ...next };
    const params = new URLSearchParams();
    if (merged.q) params.set("q", merged.q);
    if (merged.kind) params.set("kind", merged.kind);
    if (merged.status) params.set("status", merged.status);
    if (merged.low) params.set("low", "1");
    if (merged.location) params.set("location", merged.location);
    const query = params.toString();
    return `/inv/assets${query ? `?${query}` : ""}`;
  };
  const hasFilters = Boolean(
    q?.trim() || kind || status || low || location,
  );

  let query = supabase
    .from("assets")
    .select(SELECT)
    .order("created_at", { ascending: false });

  const cleanQ = q?.trim().replace(/[,%()]/g, " ") || "";

  // A handheld scanner gun types the asset tag + Enter. An exact tag match
  // jumps straight to that asset's detail page instead of a search list.
  if (cleanQ) {
    const { data: hits } = await supabase
      .from("assets")
      .select("id, asset_tag")
      .ilike("asset_tag", cleanQ);
    const hit = (hits ?? [])[0];
    if (hit) redirect(`/inv/assets/${hit.id}`);
  }

  if (low) query = query.eq("kind", "bulk");
  else if (kind) query = query.eq("kind", kind);
  if (status) query = query.eq("status", status);
  if (location === "none") query = query.is("location_id", null);
  else if (location) query = query.in("location_id", locations.ids(location));

  if (cleanQ) {
    // Model names are matched via their ids; PostgREST won't filter parents on a
    // joined column.
    const { data: modelHits } = await supabase
      .from("models")
      .select("id")
      .ilike("name", `%${cleanQ}%`);
    const modelIds = (modelHits ?? []).map((model) => model.id);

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

  const { data } = await query;
  let rows = (data as unknown as AssetRow[]) ?? [];
  if (low) rows = rows.filter(isLowStock);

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
        </p>
      </div>

      <AssetCsv
        action={
          <Link href="/inv/assets/new" className="btn-primary">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
              className="h-4 w-4"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            New asset
          </Link>
        }
      />

      {deleted && (
        <p className="rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Deleted the asset.
          {lines ? ` It came off ${lines} project ${Number(lines) === 1 ? "gear list" : "gear lists"}.` : ""}
        </p>
      )}

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="card-flush">
        <div className="flex flex-col gap-3 p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="group"
              aria-label="Status"
              className="flex flex-wrap items-center gap-1.5"
            >
              <span className="section-label mr-1">Status</span>
              {STATUSES.map((option) => {
                const active = (status ?? "") === option.value;
                return (
                  <Link
                    key={option.value || "all"}
                    href={filterHref({ status: option.value || undefined })}
                    aria-current={active ? "true" : undefined}
                    className={active ? "pill-active" : "pill"}
                  >
                    {option.label}
                  </Link>
                );
              })}
            </div>

            <SearchBox
              action="/inv/assets"
              placeholder="Search tag, name, serial"
              label="Search assets"
              defaultValue={q ?? ""}
              className="w-full sm:w-64"
            >
              {kind && <input type="hidden" name="kind" value={kind} />}
              {status && <input type="hidden" name="status" value={status} />}
              {low && <input type="hidden" name="low" value="1" />}
              {location && (
                <input type="hidden" name="location" value={location} />
              )}
            </SearchBox>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Type"
              className="flex flex-wrap items-center gap-1.5"
            >
              <span className="section-label mr-1">Type</span>
              {KINDS.map((option) => {
                const active = !low && (kind ?? "") === option.value;
                return (
                  <Link
                    key={option.value || "all"}
                    href={filterHref({
                      kind: option.value || undefined,
                      low: false,
                    })}
                    aria-current={active ? "true" : undefined}
                    className={active ? "pill-active" : "pill"}
                  >
                    {option.label}
                  </Link>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <AssetLocationFilter
                value={location ?? ""}
                options={locations.options}
                q={q}
                kind={kind}
                status={status}
                low={low ? "1" : ""}
              />
              <Link
                href={filterHref(
                  low
                    ? { low: false, kind: undefined }
                    : { low: true, kind: undefined },
                )}
                aria-current={low ? "true" : undefined}
                className={low ? "pill-active" : "pill"}
              >
                Low stock
              </Link>
              {hasFilters && (
                <Link href="/inv/assets" className="link-quiet">
                  Clear
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="border-b border-line bg-page">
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
                      href={`/inv/assets/${asset.id}`}
                      aria-label={`Open ${asset.name ?? asset.asset_tag ?? "asset"}`}
                      className="absolute inset-0 rounded-sm focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none focus-visible:ring-inset"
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
                  <td colSpan={7} className="px-4 py-10 text-center">
                    <p className="text-sm font-medium text-ink">
                      {hasFilters ? "Nothing matches these filters" : "No assets yet"}
                    </p>
                    <p className="muted mt-1">
                      {hasFilters ? (
                        <>
                          Try a different search or{" "}
                          <Link href="/inv/assets" className="text-brand">
                            clear the filters
                          </Link>
                          .
                        </>
                      ) : (
                        <>
                          <Link href="/inv/assets/new" className="text-brand">
                            Add an asset
                          </Link>{" "}
                          to get started.
                        </>
                      )}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
