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
        <div key={row.label} className="flex items-start gap-2.5">
          {row.icon && (
            <span className="mt-0.5 shrink-0 text-muted">{row.icon}</span>
          )}
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
              {row.label}
            </p>
            <p className="mt-1 text-sm font-medium text-ink">{row.value}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
