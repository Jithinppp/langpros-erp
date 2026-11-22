import { getAvailability } from "@/lib/queries/availability";
import { formatWhen } from "@/lib/when";

const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const iso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;

// Rentman-style availability: pick a period, see per item what you own,
// which jobs already claimed from it, and what is still free.
export default async function AvailabilityView({
  from,
  to,
  q,
  area,
}: {
  from?: string;
  to?: string;
  q?: string;
  /** For the period form's action: /inv/availability or /pm/availability. */
  area: string;
}) {
  const today = new Date();
  const periodFrom = /^\d{4}-\d{2}-\d{2}$/.test(from ?? "")
    ? (from as string)
    : iso(today);
  const periodTo = /^\d{4}-\d{2}-\d{2}$/.test(to ?? "")
    ? (to as string)
    : iso(addDays(today, 30));

  const rows = await getAvailability(periodFrom, periodTo, q);
  const claimCount = rows.reduce((sum, row) => sum + row.claims.length, 0);
  const shortCount = rows.filter((row) => row.free < 0).length;

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Availability</p>
        <h1 className="page-title mt-1">Availability</h1>
        <p className="muted mt-1">
          {periodFrom} → {periodTo} · {rows.length}{" "}
          {rows.length === 1 ? "item" : "items"} · {claimCount}{" "}
          {claimCount === 1 ? "claim" : "claims"}
          {shortCount > 0
            ? ` · ${shortCount} ${shortCount === 1 ? "item" : "items"} short`
            : ""}
        </p>
      </div>

      <form action={area} className="flex flex-wrap items-end gap-3">
        <label>
          <span className="label">From</span>
          <input
            name="from"
            type="date"
            defaultValue={periodFrom}
            className="input"
          />
        </label>
        <label>
          <span className="label">To</span>
          <input
            name="to"
            type="date"
            defaultValue={periodTo}
            className="input"
          />
        </label>
        <label>
          <span className="label">Search</span>
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Item name"
            className="input w-52"
          />
        </label>
        <button className="btn-primary shrink-0">Check</button>
      </form>

      {rows.length === 0 ? (
        <div className="card">
          <p className="muted">
            No count items match — bulk stock and numbered units appear here
            once they exist.
          </p>
        </div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line bg-page">
              <tr className="text-left">
                <th className="px-4 py-2 font-medium">Item</th>
                <th className="px-4 py-2 font-medium">Claims in period</th>
                <th className="px-4 py-2 text-right font-medium">Stock</th>
                <th className="px-4 py-2 text-right font-medium">Free</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const committed = row.claims.reduce(
                  (sum, claim) => sum + claim.quantity,
                  0,
                );
                return (
                  <tr
                    key={`${row.kind}:${row.id}`}
                    className="border-b border-line last:border-0 align-top"
                  >
                    <td className="px-4 py-3">
                      <p className="text-ink">
                        {row.label}
                        <span className="badge ml-2 bg-page text-muted">
                          {row.kind === "units"
                            ? "numbered units"
                            : "bulk stock"}
                        </span>
                      </p>
                      {row.make && (
                        <p className="mt-0.5 text-xs text-muted">{row.make}</p>
                      )}
                      {row.kind === "units" && row.outNow > 0 && (
                        <p className="mt-1 text-xs text-amber-700">
                          {row.outNow} out on shows right now
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {row.claims.length === 0 ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <ul className="space-y-1.5">
                          {row.claims.map((claim, index) => (
                            <li key={index} className="text-xs">
                              <span className="font-mono font-medium text-brand">
                                {claim.jobId}
                              </span>
                              <span className="text-muted">
                                {" · "}
                                {formatWhen(claim.loadIn) ?? "?"} →{" "}
                                {formatWhen(claim.loadOut) ?? "?"} · ×
                                {claim.quantity}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-muted">
                      {row.total.toLocaleString()}
                      {committed > 0 && (
                        <span className="block text-xs text-muted">
                          −{committed.toLocaleString()} claimed
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {row.free < 0 ? (
                        <span className="badge bg-amber-50 text-amber-700">
                          short {Math.abs(row.free).toLocaleString()}
                        </span>
                      ) : (
                        <span className="font-mono font-semibold text-ink">
                          {row.free.toLocaleString()}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="muted text-xs">
        Free = stock minus what active projects in the period have claimed.
        Sub-rented lines never count against it; gear physically out shows as
        the amber note until it is scanned back in.
      </p>
    </div>
  );
}
