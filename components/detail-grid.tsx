import type { ReactNode } from "react";

// The shared details layout: labeled value blocks in a grid — a summary
// panel, not a line-by-line table. Empty fields stay hidden.
export default function DetailGrid({
  rows,
  emptyText = "No details recorded yet.",
}: {
  rows: { label: string; value: ReactNode; icon?: ReactNode }[];
  emptyText?: string;
}) {
  const filled = rows.filter(
    (row) => row.value !== null && row.value !== undefined && row.value !== "",
  );
  if (filled.length === 0) return <p className="muted mt-2">{emptyText}</p>;

  return (
    <div className="mt-1 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
      {filled.map((row) => (
        <div key={row.label} className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted">
            {row.label}
            {row.icon && (
              <span className="shrink-0 text-muted">{row.icon}</span>
            )}
          </p>
          <p className="mt-1 text-sm font-medium text-ink">{row.value}</p>
        </div>
      ))}
    </div>
  );
}
