import { createServerClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/maintenance";
import { createSchedule, logRecord } from "./actions";
import type { Asset, Frequency, MaintenanceRecord, MaintenanceSchedule, MaintType } from "@/lib/types";

type ScheduleRow = MaintenanceSchedule & {
  assets: { name: string | null; asset_tag: string | null } | null;
};

const TYPES: MaintType[] = ["repair", "service", "inspection", "safety_test"];
const FREQUENCIES: Frequency[] = ["daily", "weekly", "monthly", "quarterly", "yearly"];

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
  const upcoming = all.filter((s) => !s.next_due_date || s.next_due_date > today);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        Maintenance
      </h1>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-4">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              Due / overdue ({overdue.length})
            </h2>
            <ScheduleList rows={overdue} />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-4">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Upcoming</h2>
            <ScheduleList rows={upcoming} />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-4">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              Recent records
            </h2>
            <ul className="divide-y divide-slate-100 text-sm">
              {(records.data as MaintenanceRecord[]).map((r) => (
                <li key={r.id} className="flex justify-between py-1.5">
                  <span className="text-slate-700">
                    {r.type} {r.description ? `— ${r.description}` : ""}
                  </span>
                  <span className="text-slate-400">{r.date}</span>
                </li>
              ))}
              {(records.data ?? []).length === 0 && (
                <li className="py-1.5 text-slate-500">No records yet.</li>
              )}
            </ul>
          </div>
        </section>

        <section className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-4">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              New recurring schedule
            </h2>
            <form action={createSchedule} className="space-y-2">
              <select name="asset_id" required className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm">
                <option value="">Select asset…</option>
                {(assets.data as Asset[]).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.asset_tag ?? a.name}
                  </option>
                ))}
              </select>
              <input name="name" placeholder="e.g. Battery check" required className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <select name="type" className="rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm">
                  {TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                <select name="frequency" className="rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm">
                  {FREQUENCIES.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-sm text-slate-500">
                  Every (n)
                  <input name="interval" type="number" min={1} defaultValue={1} className="mt-1 w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5" />
                </label>
                <label className="text-sm text-slate-500">
                  First due (optional)
                  <input name="next_due_date" type="date" className="mt-1 w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5" />
                </label>
              </div>
              <textarea name="notes" placeholder="Notes" rows={2} className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm" />
              <button className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">
                Create schedule
              </button>
            </form>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-4">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Log a record</h2>
            <form action={logRecord} className="space-y-2">
              <select name="asset_id" required className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm">
                <option value="">Select asset…</option>
                {(assets.data as Asset[]).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.asset_tag ?? a.name}
                  </option>
                ))}
              </select>
              <select name="schedule_id" className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm">
                <option value="">— ad-hoc (no schedule) —</option>
                {all.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.assets?.asset_tag ?? "?"} — {s.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select name="type" className="rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm">
                  {TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                <input name="date" type="date" defaultValue={today} className="rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input name="cost" type="number" step="0.01" placeholder="Cost" className="rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm" />
                <input name="performed_by" placeholder="Performed by" className="rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm" />
              </div>
              <textarea name="description" placeholder="Description" rows={2} className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-1.5 text-sm" />
              <button className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">
                Log record
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}

function ScheduleList({ rows }: { rows: ScheduleRow[] }) {
  if (rows.length === 0) return <p className="text-sm text-slate-500">Nothing here.</p>;
  return (
    <ul className="divide-y divide-slate-100 text-sm">
      {rows.map((s) => (
        <li key={s.id} className="flex items-center justify-between py-1.5">
          <span className="text-slate-800">
            {s.assets?.asset_tag ?? s.assets?.name ?? "?"} — {s.name}{" "}
            <span className="text-xs text-slate-400">
              ({s.frequency}, every {s.interval})
            </span>
          </span>
          <span className="text-slate-500">due {s.next_due_date ?? "—"}</span>
        </li>
      ))}
    </ul>
  );
}
