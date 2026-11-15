import { createServerClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/maintenance";
import AssetPicker from "@/components/asset-picker";
import { createSchedule, logRecord } from "./actions";
import type {
  Frequency,
  MaintenanceRecord,
  MaintenanceSchedule,
  MaintType,
} from "@/lib/types";

type ScheduleRow = MaintenanceSchedule & {
  assets: { name: string | null; asset_tag: string | null } | null;
};

type RecordRow = MaintenanceRecord & {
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

// "Name (TAG)" so a dropdown entry is identifiable, not a bare id.
function assetLabel(asset: {
  id?: string;
  name: string | null;
  asset_tag: string | null;
}): string {
  const name = asset.name?.trim() || "Unnamed";
  const tag = asset.asset_tag || asset.id?.slice(0, 8) || "no tag";
  return `${name} (${tag})`;
}

export default async function MaintenancePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createServerClient();
  const today = formatDate(new Date());

  const [schedules, records] = await Promise.all([
    supabase
      .from("maintenance_schedules")
      .select("*, assets(name, asset_tag)")
      .order("next_due_date"),
    supabase
      .from("maintenance_records")
      .select("*, assets(name, asset_tag)")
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
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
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
                    : "bg-page text-muted"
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
                {((records.data as unknown as RecordRow[]) ?? []).map((record) => (
                  <li
                    key={record.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-ink">
                        {record.assets
                          ? `${assetLabel(record.assets)} · `
                          : ""}
                        <span className="capitalize">
                          {record.type.replace("_", " ")}
                        </span>
                        {record.description && (
                          <span className="text-muted">
                            {" "}
                            — {record.description}
                          </span>
                        )}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted">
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
            <form action={createSchedule} className="form-stack">
              <AssetPicker name="asset_id" label="Asset" />
              <label>
                <span className="label">Name</span>
                <input
                  name="name"
                  placeholder="e.g. Battery check"
                  required
                  maxLength={120}
                  className="input"
                />
              </label>
              <div className="form-grid">
                <label>
                  <span className="label">Type</span>
                  <select name="type" className="input select capitalize">
                    {TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="label">Frequency</span>
                  <select name="frequency" className="input select capitalize">
                    {FREQUENCIES.map((frequency) => (
                      <option key={frequency} value={frequency}>
                        {frequency}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="form-grid">
                <label>
                  <span className="label">Every (n)</span>
                  <input
                    name="interval"
                    type="number"
                    min={1}
                    max={365}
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
                <textarea name="notes" rows={2} maxLength={1000} className="input" />
              </label>
              <div className="form-actions">
                <button className="btn-primary">Create schedule</button>
              </div>
            </form>
          </section>

          <section className="card">
            <h2 className="card-title mb-3">Log a record</h2>
            <form action={logRecord} className="form-stack">
              <AssetPicker name="asset_id" label="Asset" />
              <label>
                <span className="label">Schedule</span>
                <select name="schedule_id" className="input select">
                  <option value="">— ad-hoc (no schedule) —</option>
                  {all.map((schedule) => (
                    <option key={schedule.id} value={schedule.id}>
                      {schedule.assets
                        ? `${assetLabel(schedule.assets)} — ${schedule.name}`
                        : `Unknown asset — ${schedule.name}`}
                    </option>
                  ))}
                </select>
              </label>
              <div className="form-grid">
                <label>
                  <span className="label">Type</span>
                  <select name="type" className="input select capitalize">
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
              <div className="form-grid">
                <label>
                  <span className="label">Cost</span>
                  <input
                    name="cost"
                    type="number"
                    step="0.01"
                    min={0}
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
                <textarea
                  name="description"
                  rows={2}
                  maxLength={1000}
                  className="input"
                />
              </label>
              <div className="form-actions">
                <button className="btn-primary">Log record</button>
              </div>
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
              {schedule.assets ? assetLabel(schedule.assets) : "Unknown asset"}
              {" — "}
              {schedule.name}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {schedule.frequency} · every {schedule.interval}
            </p>
          </div>
          <span
            className={`shrink-0 text-xs font-medium ${
              tone === "danger" ? "text-red-600" : "text-muted"
            }`}
          >
            {schedule.next_due_date ?? "—"}
          </span>
        </li>
      ))}
    </ul>
  );
}
