import type { ReactNode } from "react";

// The shared details layout: labeled value blocks in a grid — a summary
// panel, not a line-by-line table. Empty fields stay hidden.
export default function DetailGrid({
  rows,
  emptyText = "No details recorded yet.",
  columns = 3,
}: {
  rows: { label: string; value: ReactNode; icon?: ReactNode }[];
  emptyText?: string;
  /** 2 inside the 40rem modals; 3 on full-width detail pages. */
  columns?: 2 | 3;
}) {
  const filled = rows.filter(
    (row) => row.value !== null && row.value !== undefined && row.value !== "",
  );
  if (filled.length === 0) return <p className="muted mt-2">{emptyText}</p>;

  return (
    <div
      className={`mt-1 grid gap-x-6 gap-y-5 sm:grid-cols-2 ${
        columns === 3 ? "lg:grid-cols-3" : ""
      }`}
    >
      {filled.map((row) => (
        <div key={row.label}>
          <div className="flex items-center gap-2">
            {row.icon && <span className="shrink-0 text-muted">{row.icon}</span>}
            <p className="text-xs font-medium tracking-wide text-muted">
              {row.label}
            </p>
          </div>
          <div className="mt-1 text-sm font-medium text-ink">{row.value}</div>
        </div>
      ))}
    </div>
  );
}
