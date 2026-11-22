import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { monthGrid, coversDay } from "@/lib/calendar";
import type { ProjectStatus } from "@/lib/types";

type ProjectRow = {
  id: string;
  job_id: string;
  status: ProjectStatus;
  event_name: string | null;
  load_in_date: string | null;
  load_out_date: string | null;
  created_by: string | null;
  clients: { name: string | null } | null;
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

const STATUS_DOTS: Record<ProjectStatus, string> = {
  draft: "bg-muted",
  confirmed: "bg-brand",
  prep: "bg-amber-400",
  on_site: "bg-emerald-500",
  completed: "bg-muted",
  cancelled: "bg-red-500",
};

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
  // PMs open the full project, techs their scan console; INV has no project
  // page, so their chip is plain.
  const projectHref =
    profile?.role === "PM"
      ? (id: string) => `/pm/projects/${id}`
      : profile?.role === "TECH"
        ? (id: string) => `/tech/projects/${id}`
        : null;
  // Prev/next keep the visitor inside their own area's calendar.
  const base =
    profile?.role === "INV"
      ? "/inv/calendar"
      : profile?.role === "PM"
        ? "/pm/calendar"
        : "/tech/calendar";

  const now = new Date();
  const parsed = /^(\d{4})-(\d{2})$/.exec(month ?? "");
  const year = parsed ? Number(parsed[1]) : now.getFullYear();
  const monthIndex = parsed ? Number(parsed[2]) - 1 : now.getMonth();

  const { data } = await supabase
    .from("projects")
    .select(
      "id, job_id, status, event_name, load_in_date, load_out_date, created_by, clients(name)",
    )
    .neq("status", "cancelled")
    .order("load_in_date", { ascending: true, nullsFirst: false });
  const projects = (data ?? []) as unknown as ProjectRow[];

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

      <section className="card overflow-x-auto p-0">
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
                const isToday = day.toDateString() === now.toDateString();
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
                        <span
                          title={`PM ${pm}${crew ? ` · ${crew}` : ""}`}
                          className="flex items-center gap-1 rounded-md bg-page px-1.5 py-1 text-[11px] leading-tight text-ink"
                        >
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOTS[project.status]}`}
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
                        </span>
                      );
                      return projectHref ? (
                        <Link
                          key={project.id}
                          href={projectHref(project.id)}
                          className="rounded-md transition-colors hover:bg-brand-soft"
                        >
                          {chip}
                        </Link>
                      ) : (
                        <div key={project.id}>{chip}</div>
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
