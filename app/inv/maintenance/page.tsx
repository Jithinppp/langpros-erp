import { createServerClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/maintenance";
import { createSchedule, logRecord } from "./actions";
import type {
  Asset,
  Frequency,
  MaintenanceRecord,
  MaintenanceSchedule,
  MaintType,
} from "@/lib/types";

type ScheduleRow = MaintenanceSchedule & {
  assets: { name: string | null; asset_tag: string | null } | null;
};

const TYPES: MaintType[] = ["repair", "service", "inspection", "safety_test"];
const FREQUENCIES: Frequency[] = [
  "daily",
  "weekly",
  "monthly",
  "quarterly",
  "yearly",
];

export default async function MaintenancePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createServerClient();
  const today = formatDate(new Date());

  const [schedules, assets, records] = await Promise.all([
    supabase
      .from("maintenance_schedules")
      .select("*, assets(name, asset_tag)")
      .order("next_due_date"),
    supabase
      .from("assets")
      .select("id, name, asset_tag, kind")
      .neq("kind", "bulk")
      .order("asset_tag"),
    supabase
      .from("maintenance_records")
      .select("*")
      .order("date", { ascending: false })
      .limit(20),
  ]);

  const all = (schedules.data as unknown as ScheduleRow[]) ?? [];
  const overdue = all.filter((s) => s.next_due_date && s.next_due_date <= today);
  const upcoming = all.filter(
    (s) => !s.next_due_date || s.next_due_date > today,
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Maintenance</h1>
        <p className="muted mt-1">
          Recurring schedules and one-off service records.
        </p>
      </div>

      {error && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-4">
          <section className="card">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="card-title">Due / overdue</h2>
              <span
                className={`badge ${
                  overdue.length > 0
                    ? "bg-red-50 text-red-600"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {overdue.length}
              </span>
            </div>
            <ScheduleList rows={overdue} tone="danger" />
          </section>

          <section className="card">
            <h2 className="card-title mb-2">Upcoming</h2>
            <ScheduleList rows={upcoming} />
          </section>

          <section className="card">
            <h2 className="card-title mb-2">Recent records</h2>
            {(records.data ?? []).length === 0 ? (
              <p className="muted py-3">No records yet.</p>
            ) : (
              <ul className="row-divide">
                {(records.data as MaintenanceRecord[]).map((record) => (
                  <li
                    key={record.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <span className="text-slate-700">
                      <span className="capitalize">{record.type}</span>
                      {record.description && (
                        <span className="text-slate-500">
                          {" "}
                          — {record.description}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-xs text-slate-400">
                      {record.date}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <section className="card">
            <h2 className="card-title mb-3">New recurring schedule</h2>
            <form action={createSchedule} className="space-y-3">
              <label>
                <span className="label">Asset</span>
                <select name="asset_id" required className="input">
                  <option value="">Select asset…</option>
                  {(assets.data as Asset[]).map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {asset.asset_tag ?? asset.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="label">Name</span>
                <input
                  name="name"
                  placeholder="e.g. Battery check"
                  required
                  className="input"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  <span className="label">Type</span>
                  <select name="type" className="input capitalize">
                    {TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="label">Frequency</span>
                  <select name="frequency" className="input capitalize">
                    {FREQUENCIES.map((frequency) => (
                      <option key={frequency} value={frequency}>
                        {frequency}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  <span className="label">Every (n)</span>
                  <input
                    name="interval"
                    type="number"
                    min={1}
                    defaultValue={1}
                    className="input"
                  />
                </label>
                <label>
                  <span className="label">First due</span>
                  <input
                    name="next_due_date"
                    type="date"
                    className="input"
                  />
                </label>
              </div>
              <label>
                <span className="label">Notes</span>
                <textarea name="notes" rows={2} className="input" />
              </label>
              <button className="btn-primary">Create schedule</button>
            </form>
          </section>

          <section className="card">
            <h2 className="card-title mb-3">Log a record</h2>
            <form action={logRecord} className="space-y-3">
              <label>
                <span className="label">Asset</span>
                <select name="asset_id" required className="input">
                  <option value="">Select asset…</option>
                  {(assets.data as Asset[]).map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {asset.asset_tag ?? asset.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="label">Schedule</span>
                <select name="schedule_id" className="input">
                  <option value="">— ad-hoc (no schedule) —</option>
                  {all.map((schedule) => (
                    <option key={schedule.id} value={schedule.id}>
                      {schedule.assets?.asset_tag ?? "?"} — {schedule.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  <span className="label">Type</span>
                  <select name="type" className="input capitalize">
                    {TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="label">Date</span>
                  <input
                    name="date"
                    type="date"
                    defaultValue={today}
                    className="input"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  <span className="label">Cost</span>
                  <input
                    name="cost"
                    type="number"
                    step="0.01"
                    className="input"
                  />
                </label>
                <label>
                  <span className="label">Performed by</span>
                  <input name="performed_by" className="input" />
                </label>
              </div>
              <label>
                <span className="label">Description</span>
                <textarea name="description" rows={2} className="input" />
              </label>
              <button className="btn-primary">Log record</button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}

function ScheduleList({
  rows,
  tone,
}: {
  rows: ScheduleRow[];
  tone?: "danger";
}) {
  if (rows.length === 0) {
    return <p className="muted py-3">Nothing here.</p>;
  }

  return (
    <ul className="row-divide">
      {rows.map((schedule) => (
        <li
          key={schedule.id}
          className="flex items-center justify-between gap-3 py-3 text-sm"
        >
          <div className="min-w-0">
            <p className="truncate text-ink">
              {schedule.assets?.asset_tag ?? schedule.assets?.name ?? "?"}
              {" — "}
              {schedule.name}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {schedule.frequency} · every {schedule.interval}
            </p>
          </div>
          <span
            className={`shrink-0 text-xs font-medium ${
              tone === "danger" ? "text-red-600" : "text-slate-500"
            }`}
          >
            {schedule.next_due_date ?? "—"}
          </span>
        </li>
      ))}
    </ul>
  );
}
