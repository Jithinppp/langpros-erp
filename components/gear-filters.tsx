"use client";

import { Input } from "@/components/ui/input";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAreaHref } from "@/components/use-area-href";
import SelectMenu from "@/components/select-menu";
import { Button } from "@/components/ui/button";

const KINDS = [
  { value: "", label: "Everything" },
  { value: "kit", label: "Kits" },
  { value: "serialized", label: "Serialized items" },
  { value: "bulk", label: "Bulk stock" },
  { value: "units", label: "Numbered units" },
  { value: "cases", label: "Flight cases" },
];

// Filters apply themselves: a select change navigates immediately, the
// search debounces. scroll: false keeps the list where your eyes are.
export default function GearFilters({
  projectId,
  categories,
  cat,
  kind,
  lineq,
}: {
  projectId: string;
  categories: { id: string; label: string }[];
  cat?: string;
  kind?: string;
  lineq?: string;
}) {
  const areaLink = useAreaHref();
  const router = useRouter();
  const [filters, setFilters] = useState({
    cat: cat ?? "",
    kind: kind ?? "",
    lineq: lineq ?? "",
  });
  const pushed = useRef(filters);

  const apply = (next: Partial<typeof filters>) => {
    const merged = { ...filters, ...next };
    pushed.current = merged;
    const params = new URLSearchParams();
    if (merged.cat) params.set("cat", merged.cat);
    if (merged.kind) params.set("kind", merged.kind);
    if (merged.lineq) params.set("lineq", merged.lineq);
    router.push(
      areaLink(`/pm/projects/${projectId}${params.size ? `?${params}` : ""}`),
      { scroll: false },
    );
  };

  // Realtime search: debounce pushes as the text settles.
  useEffect(() => {
    if (filters.lineq === pushed.current.lineq) return;
    const timer = setTimeout(() => {
      const merged = { ...filters, lineq: filters.lineq };
      pushed.current = merged;
      const params = new URLSearchParams();
      if (merged.cat) params.set("cat", merged.cat);
      if (merged.kind) params.set("kind", merged.kind);
      if (merged.lineq) params.set("lineq", merged.lineq);
      router.push(
        areaLink(`/pm/projects/${projectId}${params.size ? `?${params}` : ""}`),
        { scroll: false },
      );
    }, 350);
    return () => clearTimeout(timer);
  }, [filters, projectId, router, areaLink]);

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div>
        <span className="label">Category</span>
        <SelectMenu
          ariaLabel="Category"
          value={filters.cat}
          onChange={(event) => {
            setFilters((prev) => ({ ...prev, cat: event.target.value }));
            apply({ cat: event.target.value });
          }}
          options={[
            { value: "", label: "All categories" },
            ...categories.map((category) => ({
              value: category.id,
              label: category.label,
            })),
          ]}
        />
      </div>
      <div>
        <span className="label">Type</span>
        <SelectMenu
          ariaLabel="Type"
          value={filters.kind}
          onChange={(event) => {
            setFilters((prev) => ({ ...prev, kind: event.target.value }));
            apply({ kind: event.target.value });
          }}
          options={KINDS.map((option) => ({
            value: option.value,
            label: option.label,
          }))}
        />
      </div>
      <div className="ml-auto flex items-end gap-2">
        <label>
          <span className="label">Search</span>
          <Input
            value={filters.lineq}
            onChange={(event) =>
              setFilters((prev) => ({ ...prev, lineq: event.target.value }))
            }
            placeholder="Type to search asset"
            className="input w-52"
          />
        </label>
        <Button variant="secondary"
          type="button"
          onClick={() => apply({ lineq: filters.lineq })}
          className="btn-ghost shrink-0"
        >
          Search
        </Button>
      </div>
    </div>
  );
}
