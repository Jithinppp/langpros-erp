"use client";

import { useRouter } from "next/navigation";

// Filters apply themselves on change, the same way the PM gear filters do;
// scroll: false keeps the list where your eyes are.
export default function AssetLocationFilter({
  value,
  options,
  q,
  kind,
  status,
  low,
}: {
  value: string;
  options: { id: string; label: string }[];
  q?: string;
  kind?: string;
  status?: string;
  low: string;
}) {
  const router = useRouter();

  return (
    <select
      // Uncontrolled so the pick shows immediately; the key remounts it if
      // the server sends a different value (Clear, back button).
      key={value}
      defaultValue={value}
      aria-label="Filter by location"
      onChange={(event) => {
        const next = event.target.value;
        const params = new URLSearchParams();
        if (q) params.set("q", q);
        if (kind) params.set("kind", kind);
        if (status) params.set("status", status);
        if (low) params.set("low", low);
        if (next) params.set("location", next);
        const query = params.toString();
        router.push(`/inv/assets${query ? `?${query}` : ""}`, {
          scroll: false,
        });
      }}
      className="input select w-full sm:w-52"
    >
      <option value="">All locations</option>
      <option value="none">No location</option>
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
