import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { formatWhen } from "@/lib/when";
import { STATUS_STYLES } from "@/lib/project-status";
import type { ProjectStatus } from "@/lib/types";
import { Badge } from "@/components/ui/badge";

type ProjectListRow = {
  id: string;
  job_id: string;
  status: string;
  event_name: string | null;
  load_in_date: string | null;
  load_out_date: string | null;
  clients: { name: string | null } | null;
};

// The tech's door into a project: everything about gear movement happens
// on the project's gear list — there is no checkout without a project.
export default async function TechPage() {
  const supabase = await createServerClient();

  const { data: me } = await supabase.auth.getUser();
  const myId = me.user?.id ?? "";
  const [{ data: allProjects }, { data: myAssignments }] = await Promise.all([
    fetchAllRows<ProjectListRow>((from, to) =>
      supabase
        .from("projects")
        .select(
          "id, job_id, status, event_name, load_in_date, load_out_date, clients(name)",
        )
        .order("load_in_date", { ascending: true, nullsFirst: false })
        .order("id")
        .range(from, to),
    ),
    supabase
      .from("project_assignments")
      .select("project_id")
      .eq("user_id", myId),
  ]);
  const assignedIds = new Set((myAssignments ?? []).map((row) => row.project_id));

  const active = (status: string) =>
    status !== "completed" && status !== "cancelled";
  const activeProjects = allProjects.filter((row) => active(row.status));
  const doneProjects = allProjects.filter((row) => !active(row.status));

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Tech</p>
        <h1 className="page-title mt-1">Projects</h1>
        <p className="muted mt-1">
          Open a project to see its gear list and check gear in and out.
        </p>
      </div>

      <section className="card">
        <h2 className="card-title mb-3">Active projects</h2>
        {activeProjects.length === 0 ? (
          <p className="muted">No active projects right now.</p>
        ) : (
          <ul className="row-divide">
            {activeProjects.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <Link
                    href={`/tech/projects/${row.id}`}
                    className="font-mono text-[13px] font-medium text-brand hover:underline"
                  >
                    {row.job_id}
                  </Link>
                  <span className="ml-2 text-sm text-ink">
                    {[row.clients?.name, row.event_name]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </span>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                    {formatWhen(row.load_in_date) ?? "?"} →{" "}
                    {formatWhen(row.load_out_date) ?? "?"}
                    <Badge variant="secondary"
                      className={`badge ${
                        STATUS_STYLES[row.status as ProjectStatus] ??
                        "bg-page text-muted capitalize"
                      }`}
                    >
                      {row.status.replace("_", " ")}
                    </Badge>
                  </p>
                </div>
                {assignedIds.has(row.id) && (
                  <Badge variant="secondary" className="badge bg-info-soft text-info">
                    you&apos;re on it
                  </Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {doneProjects.length > 0 && (
        <section className="card">
          <h2 className="card-title mb-3">Past projects</h2>
          <ul className="row-divide">
            {doneProjects.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 opacity-75"
              >
                <div className="min-w-0">
                  <Link
                    href={`/tech/projects/${row.id}`}
                    className="font-mono text-[13px] font-medium text-muted hover:underline"
                  >
                    {row.job_id}
                  </Link>
                  <span className="ml-2 text-sm text-muted">
                    {[row.clients?.name, row.event_name]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </span>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                    {formatWhen(row.load_in_date) ?? "?"} →{" "}
                    {formatWhen(row.load_out_date) ?? "?"}
                    <Badge variant="secondary"
                      className={`badge ${
                        STATUS_STYLES[row.status as ProjectStatus] ??
                        "bg-page text-muted capitalize"
                      }`}
                    >
                      {row.status.replace("_", " ")}
                    </Badge>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
