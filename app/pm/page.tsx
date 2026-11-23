import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { formatWhen } from "@/lib/when";
import type { ProjectStatus } from "@/lib/types";

type ProjectRow = {
  id: string;
  job_id: string;
  event_name: string | null;
  load_in_date: string | null;
  load_out_date: string | null;
  status: ProjectStatus;
  color: string | null;
  created_by: string | null;
  clients: { name: string | null } | null;
};

const STATUS_STYLES: Record<ProjectStatus, string> = {
  draft: "bg-page text-muted",
  confirmed: "bg-brand-soft text-brand",
  prep: "bg-amber-50 text-amber-700",
  on_site: "bg-emerald-50 text-emerald-700",
  completed: "bg-page text-muted",
  cancelled: "bg-red-50 text-red-700",
};

const PAGE = 50;

const STATUS_FALLBACK: Record<ProjectStatus, string> = {
  draft: "#9aa0b0",
  confirmed: "#5b6ee1",
  prep: "#e6a23c",
  on_site: "#3aa76d",
  completed: "#b3b8c4",
  cancelled: "#e05252",
};

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { q, page } = await searchParams;
  const supabase = await createServerClient();
  const profile = await getProfile();
  const isPM = profile?.role === "PM";

  const pageNumber = Math.max(1, Number(page) || 1);
  const from = (pageNumber - 1) * PAGE;
  const cleanQ = q?.trim().replace(/[,%()]/g, " ") || "";

  let query = supabase
    .from("projects")
    .select("id, job_id, event_name, load_in_date, load_out_date, status, created_by, clients(name)", {
      count: "exact",
    });
  if (cleanQ) {
    // PostgREST cannot filter on a joined column; match client names by id.
    const { data: clientHits } = await supabase
      .from("clients")
      .select("id")
      .ilike("name", `%${cleanQ}%`);
    query = query.or(
      [
        `job_id.ilike.%${cleanQ}%`,
        `event_name.ilike.%${cleanQ}%`,
        ...((clientHits ?? []).length > 0
          ? [`client_id.in.(${(clientHits ?? []).map((c) => c.id).join(",")})`]
          : []),
      ].join(","),
    );
  }

  const { data, count } = await query
    .order("load_in_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range(from, from + PAGE - 1);

  const rows = (data ?? []) as unknown as ProjectRow[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));

  const pmIds = [...new Set(rows.map((r) => r.created_by).filter(Boolean))];
  const names = new Map<string, string | null>();
  if (pmIds.length > 0) {
    const { data: pms } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", pmIds as string[]);
    for (const pm of pms ?? []) names.set(pm.id, pm.full_name);
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Projects</p>
        <h1 className="page-title mt-1">Projects</h1>
        <p className="muted mt-1">
          {total} {total === 1 ? "project" : "projects"}
          {cleanQ ? ` matching “${cleanQ}”` : ""}
          {" · "}
          <Link href="/pm/calendar" className="link-quiet">
            open the calendar
          </Link>
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form action="/pm" className="flex items-center gap-2">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Search job, event or client"
            className="input w-64"
          />
          <button className="btn-ghost">Search</button>
        </form>
        {isPM && (
          <Link href="/pm/new" className="btn-primary">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
              className="h-4 w-4"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            New project
          </Link>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="card">
          <p className="muted">
            {cleanQ
              ? "No project matches that search."
              : "No projects yet. Create the first one — job numbers are assigned automatically."}
          </p>
        </div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="text-left">
                <th className="th">Job</th>
                <th className="th">Client</th>
                <th className="th">Event</th>
                <th className="th">Load in</th>
                <th className="th">Load out</th>
                <th className="th">PM</th>
                <th className="th">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-line last:border-0">
                  <td className="td">
                    <Link
                      href={`/pm/projects/${row.id}`}
                      className="flex items-center gap-1.5 font-mono text-[13px] font-medium text-brand"
                    >
                      <span
                        style={{
                          backgroundColor:
                            row.color ?? STATUS_FALLBACK[row.status],
                        }}
                        className="h-2 w-2 rounded-full"
                      />
                      {row.job_id}
                    </Link>
                  </td>
                  <td className="td">
                    <Link
                      href={`/pm/projects/${row.id}`}
                      className="flex items-center gap-1.5 font-mono text-[13px] font-medium text-brand"
                    >
                      <span
                        style={{
                          backgroundColor:
                            row.color ?? STATUS_FALLBACK[row.status],
                        }}
                        className="h-2 w-2 rounded-full"
                      />
                      {row.job_id}
                    </Link>
                  </td>
                  <td className="td text-ink">{row.clients?.name ?? "—"}</td>
                  <td className="td">{row.event_name ?? "—"}</td>
                  <td className="td">{formatWhen(row.load_in_date) ?? "—"}</td>
                  <td className="td">{formatWhen(row.load_out_date) ?? "—"}</td>
                  <td className="td">
                    {row.created_by ? names.get(row.created_by) ?? "—" : "—"}
                  </td>
                  <td className="td">
                    <span className={`badge ${STATUS_STYLES[row.status]}`}>
                      {row.status.replace("_", " ")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-between">
          {pageNumber > 1 ? (
            <Link
              href={`/pm?${new URLSearchParams({
                ...(q ? { q } : {}),
                page: String(pageNumber - 1),
              })}`}
              className="btn-ghost"
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="muted">
            Page {pageNumber} of {pages}
          </span>
          {pageNumber < pages ? (
            <Link
              href={`/pm?${new URLSearchParams({
                ...(q ? { q } : {}),
                page: String(pageNumber + 1),
              })}`}
              className="btn-ghost"
            >
              Next
            </Link>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  );
}
