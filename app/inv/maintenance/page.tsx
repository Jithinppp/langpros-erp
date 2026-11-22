import { createServerClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/maintenance";
import { AddModal } from "@/components/entity-modal";
import {
  LogMaintenanceFields,
  RecurringScheduleFields,
} from "@/components/maintenance-fields";
import type {
  MaintenanceRecord,
  MaintenanceSchedule,
} from "@/lib/types";

type ScheduleRow = MaintenanceSchedule & {
  assets: { name: string | null; asset_tag: string | null } | null;
};

type RecordRow = MaintenanceRecord & {
  assets: { name: string | null; asset_tag: string | null } | null;
};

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
          <div className="flex flex-wrap gap-2">
            <AddModal
              title="Log maintenance"
              trigger={<span className="btn-primary">Log maintenance</span>}
            >
              <LogMaintenanceFields />
            </AddModal>
            <AddModal
              title="New recurring schedule"
              trigger={<span className="btn-ghost">Recurring schedule</span>}
            >
              <RecurringScheduleFields />
            </AddModal>
          </div>
          <p className="muted text-xs">
            Log covers the one-off repair or service; a recurring schedule
            advances itself every time you log against it.
          </p>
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
