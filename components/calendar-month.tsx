import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { getProfile } from "@/lib/auth";
import { isPmInv } from "@/lib/roles";
import { companyDay, formatWhen } from "@/lib/when";
import { monthGrid, coversDay } from "@/lib/calendar";
import type { ProjectStatus } from "@/lib/types";

type ProjectRow = {
  id: string;
  job_id: string;
  status: ProjectStatus;
  color: string | null;
  event_name: string | null;
  event_start_date: string | null;
  event_end_date: string | null;
  load_in_date: string | null;
  load_out_date: string | null;
  hall_name: string | null;
  created_by: string | null;
  clients: { name: string | null } | null;
  venues: { name: string | null } | null;
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// Projects without a picked colour fall back to a status shade.
const STATUS_FALLBACK: Record<ProjectStatus, string> = {
  draft: "#9aa0b0",
  confirmed: "#5b6ee1",
  prep: "#e6a23c",
  on_site: "#3aa76d",
  completed: "#b3b8c4",
  cancelled: "#e05252",
};

const dotColor = (project: { status: ProjectStatus; color: string | null }) =>
  project.color ?? STATUS_FALLBACK[project.status];

// The details card that appears above a chip on hover: the event at a
// glance without leaving the calendar.
function ProjectHover({
  project,
  pm,
  crew,
}: {
  project: ProjectRow;
  pm: string;
  crew: string;
}) {
  const show =
    project.event_start_date && project.event_end_date
      ? project.event_start_date.slice(0, 10) ===
        project.event_end_date.slice(0, 10)
        ? formatWhen(project.event_start_date)
        : `${formatWhen(project.event_start_date)} → ${formatWhen(project.event_end_date)}`
      : null;
  return (
    <span className="pointer-events-none absolute bottom-full left-0 z-20 mb-1 hidden w-72 rounded-lg border border-line bg-white p-3 text-left shadow-[0_12px_32px_rgba(16,17,20,0.14)] group-hover:block">
      <span className="flex items-center gap-1.5">
        <span
          style={{ backgroundColor: dotColor(project) }}
          className="h-2 w-2 rounded-full"
        />
        <span className="font-mono text-[11px] font-semibold text-ink">
          {project.job_id}
        </span>
        <span className="text-[11px] capitalize text-muted">
          {project.status.replace("_", " ")}
        </span>
      </span>
      {(project.clients?.name || project.event_name) && (
        <span className="mt-1.5 block text-xs font-medium text-ink">
          {[project.clients?.name, project.event_name].filter(Boolean).join(" · ")}
        </span>
      )}
      {show && (
        <span className="mt-1 block text-[11px] text-muted">Show: {show}</span>
      )}
      {(project.load_in_date || project.load_out_date) && (
        <span className="mt-0.5 block text-[11px] text-muted">
          Load in {formatWhen(project.load_in_date) ?? "—"} · out{" "}
          {formatWhen(project.load_out_date) ?? "—"}
        </span>
      )}
      {(project.venues?.name || project.hall_name) && (
        <span className="mt-0.5 block text-[11px] text-muted">
          {[project.venues?.name, project.hall_name].filter(Boolean).join(" · ")}
        </span>
      )}
      {(pm || crew) && (
        <span className="mt-1 block text-[11px] text-muted">
          {pm ? `PM ${pm}` : ""}
          {pm && crew ? " · " : ""}
          {crew ? `Crew ${crew}` : ""}
        </span>
      )}
    </span>
  );
}

function monthParam(offset: number, year: number, month: number): string {
  const date = new Date(year, month + offset, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export default async function CalendarMonth({
  month,
}: {
  month?: string;
}) {
  const supabase = await createServerClient();
  const profile = await getProfile();
  // One simple detail page for every role; PM/TECH jump to their own
  // tools from there.
  const projectHref = (id: string) =>
    isPmInv(profile?.role) ? `/pm-inv/projects/${id}` : `/projects/${id}`;
  // Prev/next keep the visitor inside their own area's calendar.
  const base =
    profile?.role === "INV"
      ? "/inv/calendar"
      : profile?.role === "PM"
        ? "/pm/calendar"
        : isPmInv(profile?.role)
          ? "/pm-inv/calendar"
          : "/tech/calendar";

  // Default to the company's current month, not the server's.
  const today = companyDay();
  const parsed = /^(\d{4})-(\d{2})$/.exec(month ?? "");
  const year = parsed ? Number(parsed[1]) : Number(today.slice(0, 4));
  const monthIndex = parsed ? Number(parsed[2]) - 1 : Number(today.slice(5, 7)) - 1;

  const { data } = await fetchAllRows<ProjectRow>((from, to) =>
    supabase
      .from("projects")
      .select(
        "id, job_id, status, color, event_name, event_start_date, event_end_date, load_in_date, load_out_date, hall_name, created_by, clients(name), venues(name)",
      )
      .neq("status", "cancelled")
      .order("load_in_date", { ascending: true, nullsFirst: false })
      .order("id")
      .range(from, to),
  );
  const projects = data;

  // Crew names for the chips' tooltips.
  const { data: assignments } = await supabase
    .from("project_assignments")
    .select("project_id, user_id");
  const crewByProject = new Map<string, string[]>();
  const userIds = new Set<string>();
  for (const row of assignments ?? []) {
    crewByProject.set(row.project_id, [
      ...(crewByProject.get(row.project_id) ?? []),
      row.user_id,
    ]);
    userIds.add(row.user_id);
  }
  for (const project of projects) {
    if (project.created_by) userIds.add(project.created_by);
  }
  const names = new Map<string, string | null>();
  if (userIds.size > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", [...userIds]);
    for (const profile of profiles ?? []) {
      names.set(profile.id, profile.full_name);
    }
  }

  const weeks = monthGrid(year, monthIndex);
  const days: { date: Date; chips: ProjectRow[] }[] = [];
  for (const week of weeks) {
    for (const day of week) {
      if (!day) continue;
      const chips = projects.filter((project) =>
        coversDay(project.load_in_date, project.load_out_date, day),
      );
      days.push({ date: day, chips });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Projects</p>
        <h1 className="page-title mt-1">
          Calendar · {MONTHS[monthIndex]} {year}
        </h1>
        <p className="muted mt-1">
          Every project window, who is on it, and the PM in charge.
        </p>
      </div>

      <div className="flex items-center justify-between">
        <Link
          href={`${base}?month=${monthParam(-1, year, monthIndex)}`}
          className="btn-ghost"
        >
          ← {MONTHS[new Date(year, monthIndex - 1, 1).getMonth()]}
        </Link>
        <Link
          href={`${base}?month=${monthParam(1, year, monthIndex)}`}
          className="btn-ghost"
        >
          {MONTHS[new Date(year, monthIndex + 1, 1).getMonth()]} →
        </Link>
      </div>

      <section className="card overflow-x-auto p-0 lg:overflow-visible">
        <div className="min-w-[720px]">
          <div className="grid grid-cols-7 border-b border-line bg-page text-center">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label) => (
              <div key={label} className="px-2 py-2 text-xs font-medium text-muted">
                {label}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {weeks.flatMap((week, weekIndex) =>
              week.map((day, index) => {
                if (!day) {
                  return (
                    <div
                      key={`pad-${weekIndex}-${index}`}
                      className="min-h-24 border-b border-r border-line/50 bg-page/40"
                    />
                  );
                }
                const entry = days.find((item) => item.date.getTime() === day.getTime());
                const chips = entry?.chips ?? [];
                const isToday =
                  `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}` ===
                  today;
                return (
                  <div
                    key={day.toISOString()}
                    className="min-h-24 space-y-1 border-b border-r border-line/50 p-1.5 last:border-r-0"
                  >
                    <p
                      className={`text-right text-xs ${isToday ? "font-bold text-brand" : "text-muted"}`}
                    >
                      {day.getDate()}
                    </p>
                    {chips.slice(0, 3).map((project) => {
                      const crew = (crewByProject.get(project.id) ?? [])
                        .map((id) => names.get(id) ?? "tech")
                        .join(", ");
                      const pm = project.created_by
                        ? names.get(project.created_by) ?? ""
                        : "";
                      const chip = (
                        <span className="group relative flex items-center gap-1 rounded-md bg-page px-1.5 py-1 text-[11px] leading-tight text-ink">
                          <span
                            style={{ backgroundColor: dotColor(project) }}
                            className="h-2 w-2 shrink-0 rounded-full"
                          />
                          <span className="truncate font-mono">
                            {project.job_id.replace("JOB-", "")}
                          </span>
                          <span className="truncate text-muted">
                            {project.clients?.name ?? project.event_name ?? ""}
                          </span>
                          {project.load_in_date?.slice(0, 10) ===
                            `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}` && (
                            <span className="shrink-0 font-medium text-brand">in</span>
                          )}
                          {project.load_out_date?.slice(0, 10) ===
                            `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}` && (
                            <span className="shrink-0 font-medium text-amber-700">out</span>
                          )}
                          <ProjectHover
                            project={project}
                            pm={pm}
                            crew={crew}
                          />
                        </span>
                      );
                      return (
                        <Link
                          key={project.id}
                          href={projectHref(project.id)}
                          className="rounded-md transition-colors hover:bg-brand-soft"
                        >
                          {chip}
                        </Link>
                      );
                    })}
                    {chips.length > 3 && (
                      <p className="px-1.5 text-[11px] text-muted">
                        +{chips.length - 3} more
                      </p>
                    )}
                  </div>
                );
              }),
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
