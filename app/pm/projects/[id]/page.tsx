import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { setProjectStatus, assignTech, removeTech } from "../../actions";
import { formatWhen } from "@/lib/when";
import DetailGrid from "@/components/detail-grid";
import ProjectDetailsForm from "@/components/project-details-form";
import ConfirmAction from "@/components/confirm-action";
import GearSection from "./gear";
import DeleteProject from "@/components/delete-project";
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
  venue: string | null;
  venue_id: string | null;
  gmap_url: string | null;
  hall_name: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  created_by: string | null;
  project_type_id: string | null;
  client_id: string | null;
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

const STATUSES: ProjectStatus[] = [
  "draft",
  "confirmed",
  "prep",
  "on_site",
  "completed",
  "cancelled",
];

export default async function ProjectDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    error?: string;
    lineq?: string;
    cat?: string;
    kind?: string;
  }>;
}) {
  const { id } = await params;
  const { error, lineq, cat, kind } = await searchParams;
  const supabase = await createServerClient();
  const profile = await getProfile();
  const isPM = profile?.role === "PM";

  const { data: raw } = await supabase
    .from("projects")
    .select(
      "*, clients(name), project_types(name), venues(name, gmap_url)",
    )
    .eq("id", id)
    .single();
  if (!raw) notFound();
  const project = raw as unknown as ProjectRow;

  const [{ data: crewRows }, { data: techs }, { data: clients }, { data: venues }] =
    await Promise.all([
      supabase
        .from("project_assignments")
        .select("user_id, created_at")
        .eq("project_id", id),
      supabase
        .from("profiles")
        .select("id, full_name")
        .eq("role", "TECH")
        .order("full_name"),
      supabase.from("clients").select("id, name").order("name"),
      supabase.from("venues").select("id, name").order("name"),
    ]);

  const crewIds = (crewRows ?? []).map((row) => row.user_id);
  let crew: { id: string; name: string | null }[] = [];
  if (crewIds.length > 0) {
    const { data: crewProfiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", crewIds);
    crew = (crewProfiles ?? []).map((row) => ({
      id: row.id,
      name: row.full_name,
    }));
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

  const frozen =
    project.status === "completed" || project.status === "cancelled";

  const rows: { label: string; value: string | null }[] = [
    { label: "Client", value: project.clients?.name ?? null },
    { label: "Type", value: project.project_types?.name ?? null },
    { label: "Event", value: project.event_name },
    {
      label: "Show times",
      value:
        project.event_start_date && project.event_end_date
          ? project.event_start_date.slice(0, 10) === project.event_end_date.slice(0, 10)
            ? formatWhen(project.event_start_date)
            : `${formatWhen(project.event_start_date)} → ${formatWhen(project.event_end_date)}`
          : formatWhen(project.event_start_date ?? project.event_end_date),
    },
    { label: "Load in", value: formatWhen(project.load_in_date) },
    { label: "Load out", value: formatWhen(project.load_out_date) },
    {
      label: "Venue",
      value:
        [project.venues?.name, project.hall_name].filter(Boolean).join(" · ") ||
        project.venue,
    },
    {
      label: "Address",
      value: [project.address, project.city].filter(Boolean).join(", ") || null,
    },
    { label: "PM in charge", value: pmName },
    { label: "Notes", value: project.notes },
  ];
  const mapUrl = project.gmap_url ?? project.venues?.gmap_url ?? null;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="page-title font-mono">{project.job_id}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className={`badge ${STATUS_STYLES[project.status]}`}
              >
                {project.status.replace("_", " ")}
              </span>
              {project.clients?.name && (
                <span className="badge bg-page text-muted">
                  {project.clients.name}
                </span>
              )}
              {frozen && (
                <span className="badge bg-page text-muted">
                  read-only once completed or cancelled
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="card">
        <h2 className="card-title">Details</h2>
        <DetailGrid rows={rows} />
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

      {isPM && (
        <section className="card">
          <h2 className="card-title mb-3">Status</h2>
          <form action={setProjectStatus} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="id" value={project.id} />
            <label>
              <span className="label">Set status</span>
              <select
                name="status"
                defaultValue={project.status}
                className="input select capitalize w-40"
              >
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status.replace("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn-primary">Save status</button>
          </form>
        </section>
      )}

      {isPM && !frozen && (
        <section className="card">
          <h2 className="card-title mb-3">Edit details</h2>
          <ProjectDetailsForm
            project={{
              id: project.id,
              event_name: project.event_name,
              event_start_date: project.event_start_date,
              event_end_date: project.event_end_date,
              load_in_date: project.load_in_date,
              load_out_date: project.load_out_date,
              client_id: project.client_id,
              venue_id: project.venue_id,
              hall_name: project.hall_name,
              address: project.address,
              city: project.city,
              gmap_url: project.gmap_url,
              color: project.color,
              notes: project.notes,
            }}
            clients={clients ?? []}
            venues={venues ?? []}
          />
        </section>
      )}

      <section id="crew" className="card">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="card-title">
            Crew
            <span className="badge ml-2 bg-page text-muted">{crew.length}</span>
          </h2>
        </div>

        {crew.length === 0 ? (
          <p className="muted">No technicians assigned yet.</p>
        ) : (
          <ul className="row-divide">
            {crew.map((member) => (
              <li
                key={member.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <span className="text-sm text-ink">{member.name ?? "—"}</span>
                {isPM && !frozen && (
                  <ConfirmAction
                    action={removeTech}
                    hidden={{ project_id: project.id, user_id: member.id }}
                    trigger="Remove"
                    triggerClassName="btn-small"
                    title={`Remove ${member.name ?? "this technician"}?`}
                    description="They can no longer scan for this project. Their recorded scans stay."
                    confirmLabel="Remove technician"
                  />
                )}
              </li>
            ))}
          </ul>
        )}

        {isPM && !frozen && (
          <form action={assignTech} className="mt-4 flex gap-2">
            <input type="hidden" name="project_id" value={project.id} />
            <select name="user_id" required className="input select">
              <option value="">— pick a technician —</option>
              {(techs ?? [])
                .filter((tech) => !crewIds.includes(tech.id))
                .map((tech) => (
                  <option key={tech.id} value={tech.id}>
                    {tech.full_name ?? tech.id.slice(0, 8)}
                  </option>
                ))}
            </select>
            <button className="btn-primary shrink-0">Assign</button>
          </form>
        )}
      </section>

      <GearSection
        project={{
          id: project.id,
          status: project.status,
          load_in_date: project.load_in_date,
          load_out_date: project.load_out_date,
        }}
        isPM={isPM}
        cat={cat}
        kind={kind}
        lineq={lineq}
      />

      {isPM && <DeleteProject projectId={project.id} jobId={project.job_id} />}
    </div>
  );
}
