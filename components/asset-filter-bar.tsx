"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SearchBox from "@/components/search-box";
import { FilterIcon } from "@/components/icons";
import { useAreaHref } from "@/components/use-area-href";
import SelectMenu from "@/components/select-menu";
import {
  applyAssetFilter,
  assetFiltersHref,
  type AssetFilterChange,
  type AssetFilters,
} from "@/lib/asset-filters";
import { categoryOptions, categoryScope } from "@/lib/categories";
import type { AssetKind, AssetStatus, Category } from "@/lib/types";
import { Button } from "@/components/ui/button";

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

        <SelectMenu
          ariaLabel="Filter by status"
          value={filters.status ?? ""}
          onChange={(event) =>
            apply({
              status: (event.target.value || undefined) as
                | AssetStatus
                | undefined,
            })
          }
          className="w-full sm:w-40"
          options={STATUSES.map((option) => ({
            value: option.value,
            label: option.label,
          }))}
        />

        <Button variant="secondary" size="sm"
          type="button"
          onClick={() => setShowMore((open) => !open)}
          aria-expanded={showMore}
          aria-controls="asset-advanced-filters"
          aria-label={showMore ? "Fewer filters" : "More filters"}
          title={showMore ? "Fewer filters" : "More filters"}
          className="btn-small min-h-11 w-11 px-0"
        >
          <FilterIcon />
        </Button>
      </div>

      {showMore && (
        <div
          id="asset-advanced-filters"
          className="grid gap-2 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <SelectMenu
            ariaLabel="Filter by type"
            value={filters.low ? "" : (filters.kind ?? "")}
            onChange={(event) =>
              apply({
                kind: (event.target.value || undefined) as AssetKind | undefined,
              })
            }
            className="w-full"
            options={KINDS.map((option) => ({
              value: option.value,
              label: option.label,
            }))}
          />

          <SelectMenu
            ariaLabel="Filter by category"
            value={filters.category ?? ""}
            onChange={(event) =>
              apply({ category: event.target.value || undefined })
            }
            className="w-full"
            options={[
              { value: "", label: "All categories" },
              ...categoryList.map((option) => ({
                value: option.id,
                label: option.path,
              })),
            ]}
          />

          <SelectMenu
            ariaLabel="Filter by model"
            value={filters.model ?? ""}
            onChange={(event) => apply({ model: event.target.value || undefined })}
            className="w-full"
            options={[
              { value: "", label: "All models" },
              ...modelList.map((item) => ({
                value: item.id,
                label: [item.make, item.name].filter(Boolean).join(" "),
              })),
            ]}
          />

          <SelectMenu
            ariaLabel="Filter by location"
            value={filters.location ?? ""}
            onChange={(event) =>
              apply({ location: event.target.value || undefined })
            }
            className="w-full"
            options={[
              { value: "", label: "All locations" },
              { value: "none", label: "No location" },
              ...locations.map((option) => ({
                value: option.id,
                label: option.label,
              })),
            ]}
          />

          <SelectMenu
            ariaLabel="Filter by stock level"
            value={filters.low ? "1" : ""}
            onChange={(event) => apply({ low: event.target.value === "1" })}
            className="w-full"
            options={STOCK.map((option) => ({
              value: option.value,
              label: option.label,
            }))}
          />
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
              filters.exact ? "justify-end bg-primary" : "justify-start bg-muted/30"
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
