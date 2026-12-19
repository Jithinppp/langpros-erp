import { getAvailability } from "@/lib/queries/availability";
import DateField from "@/components/date-field";
import { companyDay, companyDayPlus, formatWhen } from "@/lib/when";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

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
  const periodFrom = /^\d{4}-\d{2}-\d{2}$/.test(from ?? "")
    ? (from as string)
    : companyDay();
  const periodTo = /^\d{4}-\d{2}-\d{2}$/.test(to ?? "")
    ? (to as string)
    : companyDayPlus(30);

  const rows = await getAvailability(periodFrom, periodTo, q);

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Availability</p>
        <h1 className="page-title mt-1">Availability</h1>
      </div>

      <form action={area} className="flex flex-wrap items-end gap-3">
        <label>
          <span className="label">From</span>
          <DateField name="from" type="date" defaultValue={periodFrom} />
        </label>
        <label>
          <span className="label">To</span>
          <DateField name="to" type="date" defaultValue={periodTo} />
        </label>
        <label>
          <span className="label">Search</span>
          <Input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Item name"
            className="input w-52"
          />
        </label>
        <Button className="btn-primary shrink-0">Check</Button>
      </form>

      {rows.length === 0 ? (
        <div className="card">
          <p className="muted">
            No count items match — bulk stock, numbered units and serialized
            units appear here once they exist.
          </p>
        </div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <Table className="w-full min-w-[760px] text-sm">
            <TableHeader>
              <TableRow className="text-left">
                <TableHead className="th">Item</TableHead>
                <TableHead className="th">Claims in period</TableHead>
                <TableHead className="th text-right">Stock</TableHead>
                <TableHead className="th text-right">Free</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="row-divide">
              {rows.map((row) => {
                const committed = row.claims.reduce(
                  (sum, claim) => sum + claim.quantity,
                  0,
                );
                return (
                  <TableRow
                    key={`${row.kind}:${row.id}`}
                    className="align-top"
                  >
                    <TableCell className="td">
                      <p className="text-ink">
                        {row.label}
                        <Badge variant="secondary" className="badge ml-2 bg-info-soft text-info">
                          {row.kind === "units"
                            ? "numbered units"
                            : row.kind === "serialized"
                              ? "serialized units"
                              : "bulk stock"}
                        </Badge>
                      </p>
                      {row.make && (
                        <p className="mt-0.5 text-xs text-muted">{row.make}</p>
                      )}
                      {(row.kind === "units" || row.kind === "serialized") &&
                        row.outNow > 0 && (
                          <p className="mt-1 text-xs text-warning">
                            {row.outNow} out on shows right now
                          </p>
                        )}
                    </TableCell>
                    <TableCell className="td">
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
                    </TableCell>
                    <TableCell className="td text-right font-mono text-muted">
                      {row.total.toLocaleString()}
                      {row.unavailable > 0 && (
                        <span className="block text-xs text-warning">
                          {row.unavailable.toLocaleString()} unavailable
                        </span>
                      )}
                      {committed > 0 && (
                        <span className="block text-xs text-muted">
                          −{committed.toLocaleString()} claimed
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="td text-right">
                      {row.free < 0 ? (
                        <Badge variant="secondary" className="badge gap-1.5 bg-negative-soft text-negative">
                          <span
                            aria-hidden="true"
                            className="h-1.5 w-1.5 rounded-full bg-negative"
                          />
                          short {Math.abs(row.free).toLocaleString()}
                        </Badge>
                      ) : (
                        <Badge variant="secondary"
                          className={`badge gap-1.5 ${
                            row.free > 0
                              ? "bg-positive-soft text-positive"
                              : "bg-warning-soft text-warning"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full ${
                              row.free > 0 ? "bg-positive" : "bg-warning"
                            }`}
                          />
                          {row.free.toLocaleString()} free
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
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
