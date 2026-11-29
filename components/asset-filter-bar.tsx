"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SearchBox from "@/components/search-box";
import {
  applyAssetFilter,
  assetFiltersHref,
  type AssetFilterChange,
  type AssetFilters,
} from "@/lib/asset-filters";
import type { AssetKind, AssetStatus } from "@/lib/types";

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
}: {
  initial: AssetFilters;
  locations: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [filters, setFilters] = useState(initial);
  const hasFilters = Boolean(
    filters.q?.trim() ||
      filters.kind ||
      filters.status ||
      filters.low ||
      filters.location,
  );

  const apply = (change: AssetFilterChange) => {
    const merged = applyAssetFilter(filters, change);
    setFilters(merged);
    router.push(assetFiltersHref(merged), { scroll: false });
  };

  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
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

      <select
        aria-label="Filter by type"
        value={filters.low ? "" : (filters.kind ?? "")}
        onChange={(event) =>
          apply({
            kind: (event.target.value || undefined) as AssetKind | undefined,
          })
        }
        className="input select w-full sm:w-36"
      >
        {KINDS.map((option) => (
          <option key={option.value || "all"} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by location"
        value={filters.location ?? ""}
        onChange={(event) =>
          apply({ location: event.target.value || undefined })
        }
        className="input select col-span-2 w-full sm:col-auto sm:w-56"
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
        onChange={(event) =>
          apply({ low: event.target.value === "1" })
        }
        className="input select col-span-2 w-full sm:col-auto sm:w-36"
      >
        {STOCK.map((option) => (
          <option key={option.value || "all"} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <div className="col-span-2 flex min-w-0 flex-1 items-center gap-2">
        <SearchBox
          action="/inv/assets"
          placeholder="Search tag, name, serial"
          label="Search assets"
          defaultValue={filters.q ?? ""}
          className="min-w-0 flex-1"
          inputClassName="min-h-11"
        >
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
        </SearchBox>
        {hasFilters && (
          <Link href="/inv/assets" className="link-quiet shrink-0">
            Clear
          </Link>
        )}
      </div>
    </div>
  );
}
