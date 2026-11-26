import type { AssetKind, AssetStatus } from "./types";

export type AssetFilters = {
  q?: string;
  kind?: AssetKind;
  status?: AssetStatus;
  low: boolean;
  location?: string;
};

export type AssetFilterChange =
  | { status: AssetStatus | undefined }
  | { kind: AssetKind | undefined }
  | { location: string | undefined }
  | { low: boolean };

// Type and low stock are mutually exclusive: low stock is a bulk-only view, so
// picking a type leaves it, and picking low stock drops the type.
export function applyAssetFilter(
  filters: AssetFilters,
  change: AssetFilterChange,
): AssetFilters {
  const next = { ...filters, ...change };
  if ("kind" in change) next.low = false;
  if ("low" in change && change.low) next.kind = undefined;
  return next;
}

// Every filter rides in the URL; this builds the link for one change so no
// pill can silently drop another filter.
export function assetFiltersHref(filters: AssetFilters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.kind) params.set("kind", filters.kind);
  if (filters.status) params.set("status", filters.status);
  if (filters.low) params.set("low", "1");
  if (filters.location) params.set("location", filters.location);
  const query = params.toString();
  return query ? `/inv/assets?${query}` : "/inv/assets";
}
