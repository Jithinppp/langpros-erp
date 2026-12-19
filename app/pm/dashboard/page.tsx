import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { companyDay, companyDayPlus, formatWhen } from "@/lib/when";
import { windowsOverlap } from "@/lib/schedule";
import type { ProjectStatus } from "@/lib/types";
import { STATUS_STYLES } from "@/lib/project-status";
import { eventEndDay, isPastEvent } from "@/lib/past-events";
import PastEventsAlert from "@/components/past-events-alert";
import { Badge } from "@/components/ui/badge";

type ProjectRow = {
  id: string;
  job_id: string;
  status: ProjectStatus;
  event_name: string | null;
  load_in_date: string | null;
  load_out_date: string | null;
  clients: { name: string | null } | null;
};

const where = (project: ProjectRow) =>
  [project.clients?.name, project.event_name].filter(Boolean).join(" · ") || "—";

const when = (project: ProjectRow) =>
  `${formatWhen(project.load_in_date) ?? "?"} → ${formatWhen(project.load_out_date) ?? "?"}`;

export default async function PmDashboardPage() {
  const supabase = await createServerClient();
  const [projectsRes, assignmentsRes, checkoutsRes] = await Promise.all([
    supabase
      .from("projects")
      .select(
        "id, job_id, status, event_name, load_in_date, load_out_date, clients(name)",
      )
      .is("deleted_at", null)
      .order("load_in_date", { ascending: true, nullsFirst: false }),
    supabase.from("project_assignments").select("project_id"),
    supabase
      .from("checkouts")
      .select("project_id")
      .is("checked_in_at", null)
      .not("project_id", "is", null),
  ]);

  const projects = (projectsRes.data ?? []) as unknown as ProjectRow[];
  const openCheckouts = checkoutsRes.data ?? [];

  const crew = new Map<string, number>();
  for (const row of assignmentsRes.data ?? []) {
    crew.set(row.project_id, (crew.get(row.project_id) ?? 0) + 1);
  }

  const openByProject = new Map<string, number>();
  for (const row of openCheckouts) {
    if (row.project_id) {
      openByProject.set(
        row.project_id,
        (openByProject.get(row.project_id) ?? 0) + 1,
      );
    }
  }

  const today = companyDay();
  const week = companyDayPlus(7);
  const horizon = companyDayPlus(14);

  const active = projects.filter(
    (project) =>
      project.status !== "completed" && project.status !== "cancelled",
  );
  const pastEvents = active
    .filter((project) => isPastEvent(project, today))
    .sort((a, b) =>
      (eventEndDay(a) ?? "").localeCompare(eventEndDay(b) ?? ""),
    );

  const loadingSoon = active.filter((project) => {
    const day = project.load_in_date?.slice(0, 10);
    return Boolean(day && day >= today && day <= week);
  });

  const liveNow = active.filter((project) =>
    windowsOverlap(project.load_in_date, project.load_out_date, today, today),
  );

  const tiles = [
    { label: "Active jobs", value: active.length },
    { label: "Loading in 7 days", value: loadingSoon.length },
    { label: "Live now", value: liveNow.length },
    {
      label: "Gear still out",
      value: openCheckouts.length,
      warn: openCheckouts.length > 0,
    },
  ];

  const upcoming = active
    .filter((project) =>
      windowsOverlap(
        project.load_in_date,
        project.load_out_date,
        today,
        horizon,
      ),
    )
    .sort((a, b) =>
      (a.load_in_date ?? "9999").localeCompare(b.load_in_date ?? "9999"),
    )
    .slice(0, 8);

  const attention = active
    .map((project) => {
      const end =
        (project.load_out_date ?? project.load_in_date)?.slice(0, 10) ?? null;
      const reasons: string[] = [];
      if ((crew.get(project.id) ?? 0) === 0 && (!end || end >= today)) {
        reasons.push("No crew");
      }
      const out = openByProject.get(project.id) ?? 0;
      if (out > 0) reasons.push(`${out} still out`);
      if (end && end < today) reasons.push("Load-out passed");
      return { project, reasons };
    })
    .filter((item) => item.reasons.length > 0)
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Planning</p>
        <h1 className="page-title mt-1">Dashboard</h1>
        <p className="muted mt-1">
          The next two weeks, and what needs a hand.
        </p>
      </div>

      <PastEventsAlert
        events={pastEvents.slice(0, 6)}
        total={pastEvents.length}
        projectBase="/pm/projects"
        listHref="/pm"
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="tile flex min-h-[92px] flex-col justify-between gap-3"
          >
            <span className="section-label">{tile.label}</span>
            <p
              className={`text-[28px] leading-8 font-semibold tracking-[-0.035em] tabular-nums ${
                tile.warn ? "text-warning" : "text-ink"
              }`}
            >
              {tile.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="card-title">Next two weeks</h2>
            <Link href="/pm/calendar" className="link-quiet">
              Open calendar
            </Link>
          </div>

          {upcoming.length === 0 ? (
            <p className="muted py-4">
              Nothing is live or loading in the next two weeks.
            </p>
          ) : (
            <ul className="row-divide">
              {upcoming.map((project) => {
                const people = crew.get(project.id) ?? 0;
                return (
                  <li
                    key={project.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/pm/projects/${project.id}`}
                        className="font-mono text-[13px] font-medium text-brand hover:underline"
                      >
                        {project.job_id}
                      </Link>
                      <span className="text-muted"> {where(project)}</span>
                      <p className="mt-0.5 text-xs text-muted">
                        {when(project)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {people === 0 && (
                        <Badge variant="secondary" className="badge bg-warning-soft text-warning">
                          No crew
                        </Badge>
                      )}
                      <Badge variant="secondary"
                        className={`badge ${STATUS_STYLES[project.status]}`}
                      >
                        {project.status.replace("_", " ")}
                      </Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="card-title">Needs a hand</h2>
            <Link href="/pm" className="link-quiet">
              All projects
            </Link>
          </div>

          {attention.length === 0 ? (
            <p className="muted py-4">Nothing needs a hand.</p>
          ) : (
            <ul className="row-divide">
              {attention.map(({ project, reasons }) => (
                <li key={project.id} className="py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      href={`/pm/projects/${project.id}`}
                      className="font-mono text-[13px] font-medium text-brand hover:underline"
                    >
                      {project.job_id}
                    </Link>
                    <div className="flex flex-wrap gap-1.5">
                      {reasons.map((reason) => (
                        <Badge variant="secondary"
                          key={reason}
                          className="badge bg-warning-soft text-warning"
                        >
                          {reason}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    {where(project)} · {when(project)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
