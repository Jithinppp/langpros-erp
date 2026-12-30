import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { isAdmin, isPmInv } from "@/lib/roles";
import DetailGrid from "@/components/detail-grid";
import GearSection from "@/app/pm/projects/[id]/gear";
import { formatWhen } from "@/lib/when";
import type { ProjectStatus } from "@/lib/types";
import { STATUS_STYLES } from "@/lib/project-status";
import { Badge } from "@/components/ui/badge";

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
  address: string | null;
  city: string | null;
  gmap_url: string | null;
  notes: string | null;
  created_by: string | null;
  clients: { name: string | null } | null;
  venues: { name: string | null; gmap_url: string | null } | null;
  project_types: { name: string | null } | null;
};

// The simple project detail every role opens from the calendar. The PM's
// manage page and the tech's scan console stay in their own areas.
export default async function SharedProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerClient();
  const profile = await getProfile();
  if (isPmInv(profile?.role) || isAdmin(profile?.role)) {
    redirect(`/pm-inv/projects/${id}`);
  }

  const { data: raw } = await supabase
    .from("projects")
    .select(
      "id, job_id, status, color, event_name, event_start_date, event_end_date, load_in_date, load_out_date, hall_name, address, city, gmap_url, notes, created_by, clients(name), venues(name, gmap_url), project_types(name)",
    )
    .eq("id", id)
    .single();
  if (!raw) notFound();
  const project = raw as unknown as ProjectRow;

  // Who runs it, and the crew — names only, readable by everyone.
  const { data: crewRows } = await supabase
    .from("project_assignments")
    .select("user_id")
    .eq("project_id", id);
  const crewIds = (crewRows ?? []).map((row) => row.user_id);
  let crewNames: (string | null)[] = [];
  if (crewIds.length > 0) {
    const { data: crewProfiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", crewIds);
    const byId = new Map(
      (crewProfiles ?? []).map((row) => [row.id, row.full_name]),
    );
    crewNames = crewIds.map((userId) => byId.get(userId) ?? null);
  }

  const pmName = project.created_by
    ? (
        await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", project.created_by)
          .single()
      ).data?.full_name ?? null
    : null;

  const mapUrl = project.gmap_url ?? project.venues?.gmap_url ?? null;
  const show =
    project.event_start_date && project.event_end_date
      ? project.event_start_date.slice(0, 10) ===
        project.event_end_date.slice(0, 10)
        ? formatWhen(project.event_start_date)
        : `${formatWhen(project.event_start_date)} → ${formatWhen(project.event_end_date)}`
      : formatWhen(project.event_start_date ?? project.event_end_date);

  const isPM = profile?.role === "PM";
  const isTECH = profile?.role === "TECH";

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="page-title">
              {project.event_name ?? "Untitled project"}
            </h1>
            <p className="mt-1 font-mono text-[13px] text-muted">
              {project.job_id}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                style={
                  project.color
                    ? { backgroundColor: project.color }
                    : undefined
                }
                className={`h-2.5 w-2.5 rounded-full ${
                  project.color ? "" : "bg-page border border-line"
                }`}
              />
              <Badge variant="secondary" className={`badge ${STATUS_STYLES[project.status]}`}>
                {project.status.replace("_", " ")}
              </Badge>
              {project.clients?.name && (
                <Badge variant="secondary" className="badge bg-page text-muted">
                  {project.clients.name}
                </Badge>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isPM && (
              <Link href={`/pm/projects/${project.id}`} className="btn-primary">
                Open in Projects
              </Link>
            )}
            {isTECH && (
              <Link
                href={`/tech/projects/${project.id}`}
                className="btn-primary"
              >
                Open scan console
              </Link>
            )}
          </div>
        </div>
      </div>

      <section className="card">
        <h2 className="card-title">Details</h2>
        <DetailGrid
          rows={[
            { label: "Client", value: project.clients?.name ?? null, icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" /></svg> },
            { label: "Type", value: project.project_types?.name ?? null, icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01" /></svg> },
            { label: "Event", value: project.event_name, icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" /></svg> },
            { label: "Show times", value: show, icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M12 6v6l4 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z" /></svg> },
            { label: "Load in", value: formatWhen(project.load_in_date), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M12 5v14M19 12l-7 7-7-7" /></svg> },
            { label: "Load out", value: formatWhen(project.load_out_date), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M12 19V5M5 12l7-7 7 7" /></svg> },
            {
              label: "Venue",
              value:
                [project.venues?.name, project.hall_name]
                  .filter(Boolean)
                  .join(" · ") || null,
              icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4M9 9h1M9 13h1M9 17h1" /></svg>,
            },
            {
              label: "Address",
              value:
                [project.address, project.city].filter(Boolean).join(", ") ||
                null,
              icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 10m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0" /></svg>,
            },
            { label: "PM in charge", value: pmName, icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" /></svg> },
            {
              label: "Crew",
              value:
                crewNames.filter(Boolean).length > 0
                  ? crewNames.filter(Boolean).join(", ")
                  : null,
              icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>,
            },
            { label: "Notes", value: project.notes, icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8" /></svg> },
          ]}
        />
        {mapUrl && (
          <a
            href={mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="link-quiet mt-3 inline-block"
          >
            Open in Google Maps
          </a>
        )}
      </section>

      <GearSection
        project={{
          id: project.id,
          job_id: project.job_id,
          event_name: project.event_name,
          status: project.status,
          load_in_date: project.load_in_date,
          load_out_date: project.load_out_date,
          event_start_date: project.event_start_date,
          event_end_date: project.event_end_date,
        }}
        // Read-only everywhere here: the PM manages from their own area.
        isPM={false}
      />
    </div>
  );
}
