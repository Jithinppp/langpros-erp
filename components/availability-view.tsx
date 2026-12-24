import { getAvailability } from "@/lib/queries/availability";
import DateField from "@/components/date-field";
import { companyDay, companyDayPlus } from "@/lib/when";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import AvailabilityClaimLink from "@/components/availability-claim";

// Rentman-style availability: pick a period, see per item what you own,
// which jobs already claimed from it, and what is still free.
export default async function AvailabilityView({
  from,
  to,
  q,
  exact = false,
  area,
}: {
  from?: string;
  to?: string;
  q?: string;
  exact?: boolean;
  /** For the period form's action: /inv/availability or /pm/availability. */
  area: string;
}) {
  const periodFrom = /^\d{4}-\d{2}-\d{2}$/.test(from ?? "")
    ? (from as string)
    : companyDay();
  const periodTo = /^\d{4}-\d{2}-\d{2}$/.test(to ?? "")
    ? (to as string)
    : companyDayPlus(30);

  const rows = await getAvailability(periodFrom, periodTo, q, exact);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title mt-1">Availability</h1>
        <p className="muted mt-1">
          Pick a period to see only the items assigned to active projects in
          that period.
        </p>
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
        <label
          title="Only match whole words: BNC won't match BNC2"
          className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm text-muted transition-colors hover:text-ink"
        >
          <input
            type="checkbox"
            name="exact"
            value="1"
            defaultChecked={exact}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className="inline-flex h-5 w-9 shrink-0 items-center justify-start rounded-full bg-muted/30 p-0.5 transition-colors peer-checked:justify-end peer-checked:bg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-link"
          >
            <span className="h-4 w-4 rounded-full bg-white shadow-sm" />
          </span>
          Exact match
        </label>
        <Button className="shrink-0">Check</Button>
      </form>

      {rows.length === 0 ? (
        <div className="card">
          <p className="muted">
            No assigned items match this period and search.
          </p>
        </div>
      ) : (
        <div className="card">
          <Table className="w-full text-sm">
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
                return (
                  <TableRow
                    key={`${row.kind}:${row.id}`}
                    className="align-top"
                  >
                    <TableCell className="td whitespace-normal">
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
                    <TableCell className="td whitespace-normal">
                      {row.claims.length === 0 ? (
                        <span className="text-muted">None</span>
                      ) : (
                        <ul className="space-y-1.5">
                          {row.claims.map((claim, index) => (
                            <li key={index} className="text-xs">
                              <AvailabilityClaimLink claim={claim} />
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
                      {row.peak > 0 && (
                        <span className="block text-xs text-muted">
                          −{row.peak.toLocaleString()} claimed at peak
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="td text-right">
                      {row.free < 0 ? (
                        <Badge variant="secondary" className="badge gap-1.5 bg-negative-soft text-negative">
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
        Free = stock minus unavailable units and the highest simultaneous
        claim in the period. Jobs in the period that don&apos;t overlap can
        reuse the same stock, so their claims are not added together.
        Sub-rented lines never count against it; gear physically out shows as
        the amber note until it is scanned back in.
      </p>
    </div>
  );
}
