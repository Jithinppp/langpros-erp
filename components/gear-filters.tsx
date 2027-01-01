"use client";

import { Input } from "@/components/ui/input";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAreaHref } from "@/components/use-area-href";
import SelectMenu from "@/components/select-menu";
import { Button } from "@/components/ui/button";

// Filters apply themselves: a select change navigates immediately, the
// search debounces. scroll: false keeps the list where your eyes are.
export default function GearFilters({
  projectId,
  categories,
  cat,
  lineq,
  basePath,
  tab,
}: {
  projectId: string;
  categories: { id: string; label: string }[];
  cat?: string;
  lineq?: string;
  /** Overrides the default PM project path (used by tech proposals). */
  basePath?: string;
  tab?: string;
}) {
  const areaLink = useAreaHref();
  const router = useRouter();
  const [filters, setFilters] = useState({
    cat: cat ?? "",
    lineq: lineq ?? "",
  });
  const pushed = useRef(filters);

  const hrefFor = useCallback(
    (merged: { cat: string; lineq: string }) => {
      const params = new URLSearchParams();
      if (tab) params.set("tab", tab);
      if (merged.cat) params.set("cat", merged.cat);
      if (merged.lineq) params.set("lineq", merged.lineq);
      const base = basePath ?? areaLink(`/pm/projects/${projectId}`);
      return `${base}${params.size ? `?${params}` : ""}`;
    },
    [areaLink, basePath, projectId, tab],
  );

  const apply = (next: Partial<typeof filters>) => {
    const merged = { ...filters, ...next };
    pushed.current = merged;
    router.push(hrefFor(merged), { scroll: false });
  };

  // Realtime search: debounce pushes as the text settles.
  useEffect(() => {
    if (filters.lineq === pushed.current.lineq) return;
    const timer = setTimeout(() => {
      const merged = { ...filters, lineq: filters.lineq };
      pushed.current = merged;
      router.push(hrefFor(merged), { scroll: false });
    }, 350);
    return () => clearTimeout(timer);
  }, [filters, hrefFor, router]);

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
      <div className="ml-auto flex items-end gap-2">
        <label>
          <span className="label">Search</span>
          <Input
            value={filters.lineq}
            onChange={(event) =>
              setFilters((prev) => ({ ...prev, lineq: event.target.value }))
            }
            placeholder="Type to search gear"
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
