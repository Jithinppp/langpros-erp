import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import DetailGrid from "@/components/detail-grid";
import GearSection from "@/app/pm/projects/[id]/gear";
import { formatWhen } from "@/lib/when";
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
  address: string | null;
  city: string | null;
  gmap_url: string | null;
  notes: string | null;
  created_by: string | null;
  clients: { name: string | null } | null;
  venues: { name: string | null; gmap_url: string | null } | null;
  project_types: { name: string | null } | null;
};

const STATUS_STYLES: Record<ProjectStatus, string> = {
  draft: "bg-page text-muted",
  confirmed: "bg-brand-soft text-brand",
  prep: "bg-amber-50 text-amber-700",
  on_site: "bg-emerald-50 text-emerald-700",
  completed: "bg-page text-muted",
  cancelled: "bg-red-50 text-red-700",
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
            <h1 className="page-title font-mono">{project.job_id}</h1>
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
              <span className={`badge ${STATUS_STYLES[project.status]}`}>
                {project.status.replace("_", " ")}
              </span>
              {(project.clients?.name || project.event_name) && (
                <span className="badge bg-page text-muted">
                  {[project.clients?.name, project.event_name]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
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
            { label: "Client", value: project.clients?.name ?? null },
            { label: "Type", value: project.project_types?.name ?? null },
            { label: "Event", value: project.event_name },
            { label: "Show times", value: show },
            { label: "Load in", value: formatWhen(project.load_in_date) },
            { label: "Load out", value: formatWhen(project.load_out_date) },
            {
              label: "Venue",
              value:
                [project.venues?.name, project.hall_name]
                  .filter(Boolean)
                  .join(" · ") || null,
            },
            {
              label: "Address",
              value:
                [project.address, project.city].filter(Boolean).join(", ") ||
                null,
            },
            { label: "PM in charge", value: pmName },
            {
              label: "Crew",
              value:
                crewNames.filter(Boolean).length > 0
                  ? crewNames.filter(Boolean).join(", ")
                  : null,
            },
            { label: "Notes", value: project.notes },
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
          status: project.status,
          load_in_date: project.load_in_date,
          load_out_date: project.load_out_date,
        }}
        // Read-only everywhere here: the PM manages from their own area.
        isPM={false}
      />
    </div>
  );
}
