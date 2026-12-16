"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SearchBox from "@/components/search-box";
import { FilterIcon } from "@/components/icons";
import { useAreaHref } from "@/components/use-area-href";
import {
  applyAssetFilter,
  assetFiltersHref,
  type AssetFilterChange,
  type AssetFilters,
} from "@/lib/asset-filters";
import { categoryOptions, categoryScope } from "@/lib/categories";
import type { AssetKind, AssetStatus, Category } from "@/lib/types";

const STATUSES: { value: AssetStatus | ""; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "available", label: "Available" },
  { value: "checked_out", label: "Checked out" },
  { value: "in_repair", label: "In repair" },
  { value: "retired", label: "Retired" },
  { value: "missing", label: "Missing" },
];

const KINDS: { value: AssetKind | ""; label: string }[] = [
  { value: "", label: "All types" },
  { value: "serialized", label: "Serialized" },
  { value: "bulk", label: "Bulk" },
  { value: "kit", label: "Kits" },
];

const STOCK = [
  { value: "", label: "All stock" },
  { value: "1", label: "Low stock" },
];

// One toolbar, one control height. Each select names its own filter, so no
// label row is needed; a change applies immediately and keeps the others.
export default function AssetFilterBar({
  initial,
  locations,
  categories,
  models,
  resultCount,
}: {
  initial: AssetFilters;
  /** Total matches for the active filters, not just the visible page. */
  resultCount?: number;
  locations: { id: string; label: string }[];
  categories: Pick<Category, "id" | "parent_id" | "name">[];
  models: {
    id: string;
    name: string;
    make: string | null;
    category_id: string | null;
  }[];
}) {
  const areaLink = useAreaHref();
  const router = useRouter();
  const [filters, setFilters] = useState(initial);
  // Start open when the URL already carries an advanced filter, so the
  // active filter is never hidden.
  const [showMore, setShowMore] = useState(
    Boolean(
      initial.kind ||
        initial.category ||
        initial.model ||
        initial.location ||
        initial.low,
    ),
  );
  const search = filters.q?.trim();
  const hasFilters = Boolean(
    filters.q?.trim() ||
      filters.kind ||
      filters.status ||
      filters.low ||
      filters.location ||
      filters.category ||
      filters.model ||
      filters.exact,
  );

  const categoryList = categoryOptions(categories);
  const scope = filters.category
    ? categoryScope(categories, filters.category)
    : null;
  const modelList = scope
    ? models.filter(
        (item) => item.category_id && scope.includes(item.category_id),
      )
    : models;

  const apply = (change: AssetFilterChange) => {
    const merged = applyAssetFilter(filters, change);
    setFilters(merged);
    router.push(areaLink(assetFiltersHref(merged)), { scroll: false });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <SearchBox
            action={areaLink("/inv/assets")}
            placeholder="Search tag, name, serial"
            label="Search assets"
            defaultValue={filters.q ?? ""}
            className="min-w-0 flex-1"
            inputClassName="min-h-11"
          >
            {filters.exact && <input type="hidden" name="exact" value="1" />}
            {filters.kind && (
              <input type="hidden" name="kind" value={filters.kind} />
            )}
            {filters.status && (
              <input type="hidden" name="status" value={filters.status} />
            )}
            {filters.low && <input type="hidden" name="low" value="1" />}
            {filters.location && (
              <input type="hidden" name="location" value={filters.location} />
            )}
            {filters.category && (
              <input type="hidden" name="category" value={filters.category} />
            )}
            {filters.model && (
              <input type="hidden" name="model" value={filters.model} />
            )}
          </SearchBox>
          {hasFilters && (
            <Link href={areaLink("/inv/assets")} className="link-quiet shrink-0">
              Clear
            </Link>
          )}
        </div>

        <select
          aria-label="Filter by status"
          value={filters.status ?? ""}
          onChange={(event) =>
            apply({
              status: (event.target.value || undefined) as
                | AssetStatus
                | undefined,
            })
          }
          className="input select w-full sm:w-40"
        >
          {STATUSES.map((option) => (
            <option key={option.value || "all"} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setShowMore((open) => !open)}
          aria-expanded={showMore}
          aria-controls="asset-advanced-filters"
          aria-label={showMore ? "Fewer filters" : "More filters"}
          title={showMore ? "Fewer filters" : "More filters"}
          className="btn-small min-h-11 w-11 px-0"
        >
          <FilterIcon />
        </button>
      </div>

      {showMore && (
        <div
          id="asset-advanced-filters"
          className="grid gap-2 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <select
            aria-label="Filter by type"
            value={filters.low ? "" : (filters.kind ?? "")}
            onChange={(event) =>
              apply({
                kind: (event.target.value || undefined) as AssetKind | undefined,
              })
            }
            className="input select w-full"
          >
            {KINDS.map((option) => (
              <option key={option.value || "all"} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={filters.category ?? ""}
            onChange={(event) =>
              apply({ category: event.target.value || undefined })
            }
            className="input select w-full"
          >
            <option value="">All categories</option>
            {categoryList.map((option) => (
              <option key={option.id} value={option.id}>
                {option.path}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by model"
            value={filters.model ?? ""}
            onChange={(event) => apply({ model: event.target.value || undefined })}
            className="input select w-full"
          >
            <option value="">All models</option>
            {modelList.map((item) => (
              <option key={item.id} value={item.id}>
                {[item.make, item.name].filter(Boolean).join(" ")}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by location"
            value={filters.location ?? ""}
            onChange={(event) =>
              apply({ location: event.target.value || undefined })
            }
            className="input select w-full"
          >
            <option value="">All locations</option>
            <option value="none">No location</option>
            {locations.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by stock level"
            value={filters.low ? "1" : ""}
            onChange={(event) => apply({ low: event.target.value === "1" })}
            className="input select w-full"
          >
            {STOCK.map((option) => (
              <option key={option.value || "all"} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <button
          type="button"
          role="switch"
          aria-checked={Boolean(filters.exact)}
          title="Only match whole words: CCU won't match CCU2"
          onClick={() => apply({ exact: !filters.exact })}
          className="inline-flex items-center gap-2 rounded-lg text-sm text-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <span
            aria-hidden="true"
            className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
              filters.exact ? "justify-end bg-brand" : "justify-start bg-muted/30"
            }`}
          >
            <span className="h-4 w-4 rounded-full bg-white shadow-sm" />
          </span>
          Exact match
        </button>

        {resultCount != null && hasFilters && (
          <p className="text-base text-ink">
            <span className="text-lg font-semibold">{resultCount}</span>{" "}
            {resultCount === 1 ? "result" : "results"}
            {search ? ` for “${search}”` : ""}
          </p>
        )}
      </div>
    </div>
  );
}
