import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { companyDay, companyDayPlus, formatWhen } from "@/lib/when";
import { Badge } from "@/components/ui/badge";

type ScheduleRow = {
  id: string;
  name: string;
  next_due_date: string | null;
  assets: { id: string; asset_tag: string | null; name: string | null } | null;
};

type RecordRow = {
  id: string;
  type: string;
  date: string | null;
  description: string | null;
  performed_by: string | null;
  assets: { id: string; asset_tag: string | null; name: string | null } | null;
};

// Maintenance, read-only: what the warehouse owes its gear and when —
// INV logs the work; the tech sees what is due before a job.
export default async function TechMaintenancePage() {
  const supabase = await createServerClient();

  const [{ data: schedules }, { data: recordData }] = await Promise.all([
    fetchAllRows<ScheduleRow>((from, to) =>
      supabase
        .from("maintenance_schedules")
        .select("id, name, next_due_date, assets(id, asset_tag, name)")
        .order("next_due_date")
        .order("id")
        .range(from, to),
    ),
    supabase
      .from("maintenance_records")
      .select("id, type, date, description, performed_by, assets(id, asset_tag, name)")
      .order("date", { ascending: false })
      .limit(25),
  ]);

  const records = (recordData ?? []) as RecordRow[];
  const today = companyDay();
  const horizon = companyDayPlus(30);

  const overdue = schedules.filter(
    (row) => row.next_due_date && row.next_due_date.slice(0, 10) < today,
  );
  const due = schedules.filter(
    (row) =>
      row.next_due_date &&
      row.next_due_date.slice(0, 10) >= today &&
      row.next_due_date.slice(0, 10) <= horizon,
  );

  const assetLabel = (row: ScheduleRow | RecordRow) =>
    row.assets
      ? [row.assets.asset_tag, row.assets.name].filter(Boolean).join(" · ")
      : "—";

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Schedule</p>
        <h1 className="page-title mt-1">Maintenance</h1>
        <p className="muted mt-1">
          {overdue.length} overdue · {due.length} due within 30 days · read-only
        </p>
      </div>

      <section className="card">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="card-title">Overdue</h2>
          <Badge variant="secondary"
            className={`badge ${
              overdue.length > 0 ? "bg-negative-soft text-negative" : "bg-page text-muted"
            }`}
          >
            {overdue.length}
          </Badge>
        </div>
        {overdue.length === 0 ? (
          <p className="muted">Nothing is overdue.</p>
        ) : (
          <ul className="row-divide">
            {overdue.map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between gap-3 py-2.5 text-sm"
              >
                <Link
                  href={`/tech/assets/${row.assets?.id}`}
                  className="min-w-0 truncate font-medium text-ink hover:text-brand"
                >
                  {assetLabel(row)} — {row.name}
                </Link>
                <span className="shrink-0 font-medium text-negative">
                  {formatWhen(row.next_due_date) ?? "—"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="card-title">Due within 30 days</h2>
          <Badge variant="secondary"
            className={`badge ${
              due.length > 0
                ? "bg-warning-soft text-warning"
                : "bg-page text-muted"
            }`}
          >
            {due.length}
          </Badge>
        </div>
        {due.length === 0 ? (
          <p className="muted">Nothing due soon.</p>
        ) : (
          <ul className="row-divide">
            {due.map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between gap-3 py-2.5 text-sm"
              >
                <Link
                  href={`/tech/assets/${row.assets?.id}`}
                  className="min-w-0 truncate font-medium text-ink hover:text-brand"
                >
                  {assetLabel(row)} — {row.name}
                </Link>
                <span className="shrink-0 font-medium text-warning">
                  {formatWhen(row.next_due_date) ?? "—"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2 className="card-title mb-3">Recent records</h2>
        {records.length === 0 ? (
          <p className="muted">No maintenance logged yet.</p>
        ) : (
          <ul className="row-divide">
            {records.map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between gap-3 py-2.5 text-sm"
              >
                <span className="min-w-0 truncate">
                  <Link
                    href={`/tech/assets/${row.assets?.id}`}
                    className="font-medium text-ink hover:text-brand"
                  >
                    {assetLabel(row)}
                  </Link>{" "}
                  <span className="capitalize text-muted">· {row.type}</span>
                  {row.description && (
                    <span className="hidden truncate text-muted sm:inline">
                      {" "}
                      — {row.description}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-muted">
                  {formatWhen(row.date) ?? "—"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
