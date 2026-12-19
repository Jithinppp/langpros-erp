import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { getProfile } from "@/lib/auth";
import { isPmLike } from "@/lib/roles";
import { formatWhen } from "@/lib/when";
import type { ProjectStatus } from "@/lib/types";
import { STATUS_FALLBACK, STATUS_STYLES } from "@/lib/project-status";
import { EyeIcon, PlusIcon } from "@/components/icons";
import AreaLink from "@/components/area-link";
import Pagination from "@/components/pagination";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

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

const PAGE = 50;

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { q, page } = await searchParams;
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const supabase = await createServerClient();
  const profile = await getProfile();
  const isPM = isPmLike(profile?.role);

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
          <Link href={areaLink("/pm/calendar")} className="link-quiet">
            open the calendar
          </Link>
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form action={areaLink("/pm")} className="flex items-center gap-2">
          <Input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Search job, event or client"
            aria-label="Search projects"
            className="input w-64"
          />
          <Button variant="secondary" className="btn-ghost">Search</Button>
        </form>
        {isPM && (
          <Link href={areaLink("/pm/new")} className="btn-primary">
            <PlusIcon />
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
        <div className="card">
          <Table className="w-full min-w-[760px] text-sm">
            <TableHeader>
              <TableRow className="text-left">
                <TableHead className="th">Job</TableHead>
                <TableHead className="th">Client</TableHead>
                <TableHead className="th">Event</TableHead>
                <TableHead className="th">Load in</TableHead>
                <TableHead className="th">Load out</TableHead>
                <TableHead className="th">PM</TableHead>
                <TableHead className="th">Status</TableHead>
                <TableHead className="th">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="row-divide">
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="td">
                    <AreaLink
                      href={`/pm/projects/${row.id}`}
                      className="flex items-center gap-1.5 font-mono text-[13px] font-medium text-ink hover:text-brand"
                    >
                      <span
                        style={{
                          backgroundColor:
                            row.color ?? STATUS_FALLBACK[row.status],
                        }}
                        className="h-2 w-2 rounded-full"
                      />
                      {row.job_id}
                    </AreaLink>
                  </TableCell>
                  <TableCell className="td text-ink">{row.clients?.name ?? "—"}</TableCell>
                  <TableCell className="td">{row.event_name ?? "—"}</TableCell>
                  <TableCell className="td">{formatWhen(row.load_in_date) ?? "—"}</TableCell>
                  <TableCell className="td">{formatWhen(row.load_out_date) ?? "—"}</TableCell>
                  <TableCell className="td">
                    {row.created_by ? names.get(row.created_by) ?? "—" : "—"}
                  </TableCell>
                  <TableCell className="td">
                    <Badge variant="secondary" className={`badge gap-1.5 ${STATUS_STYLES[row.status]}`}>
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: STATUS_FALLBACK[row.status] }}
                      />
                      {row.status.replace("_", " ")}
                    </Badge>
                  </TableCell>
                  <TableCell className="td text-right">
                    <AreaLink
                      href={`/pm/projects/${row.id}`}
                      aria-label={`Open ${row.event_name ?? row.job_id}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-brand"
                    >
                      <EyeIcon />
                    </AreaLink>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Pagination
        page={pageNumber}
        pages={pages}
        href={(target) =>
          areaLink(
            `/pm?${new URLSearchParams({
              ...(q ? { q } : {}),
              page: String(target),
            })}`,
          )
        }
      />
    </div>
  );
}
