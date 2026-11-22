import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { updateProject, assignTech, removeTech } from "../../actions";
import { formatWhen } from "@/lib/when";
import GearSection from "./gear";
import type { ProjectStatus } from "@/lib/types";

type ProjectRow = {
  id: string;
  job_id: string;
  status: ProjectStatus;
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

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-ink">{value}</p>
    </div>
  );
}

export default async function ProjectDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; lineq?: string }>;
}) {
  const { id } = await params;
  const { error, lineq } = await searchParams;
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
  const filled = rows.filter((row) => row.value);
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
        {filled.length === 0 ? (
          <p className="muted mt-2">No details recorded yet.</p>
        ) : (
          <div className="mt-1 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            {filled.map((row) => (
              <Field key={row.label} label={row.label} value={row.value} />
            ))}
          </div>
        )}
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
          <form action={updateProject} className="flex flex-wrap items-end gap-3">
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
          <form action={updateProject} className="form-stack max-w-2xl">
            <input type="hidden" name="id" value={project.id} />
            <div className="form-grid">
              <label>
                <span className="label">Event name</span>
                <input
                  name="event_name"
                  defaultValue={project.event_name ?? ""}
                  maxLength={160}
                  className="input"
                />
              </label>
              <label>
                <span className="label">Client</span>
                <select
                  name="client_id"
                  defaultValue={project.client_id ?? ""}
                  className="input select"
                >
                  <option value="">— none —</option>
                  {(clients ?? []).map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="form-grid">
              <label>
                <span className="label">Event start date</span>
                <input
                  name="event_start_date"
                  type="datetime-local"
                  defaultValue={project.event_start_date?.slice(0, 16) ?? ""}
                  className="input"
                />
                <span className="mt-1 block text-xs text-muted">
                  The first show day and its start time.
                </span>
              </label>
              <label>
                <span className="label">Event end date</span>
                <input
                  name="event_end_date"
                  type="datetime-local"
                  defaultValue={project.event_end_date?.slice(0, 16) ?? ""}
                  className="input"
                />
                <span className="mt-1 block text-xs text-muted">
                  The last show day and end time — same as start for one-day shows.
                </span>
              </label>
            </div>
            <div className="form-grid">
              <label>
                <span className="label">Load-in date</span>
                <input
                  name="load_in_date"
                  type="datetime-local"
                  defaultValue={project.load_in_date?.slice(0, 16) ?? ""}
                  className="input"
                />
                <span className="mt-1 block text-xs text-muted">
                  Gear goes into the venue, at this time — before the show.
                </span>
              </label>
              <label>
                <span className="label">Load-out date</span>
                <input
                  name="load_out_date"
                  type="datetime-local"
                  defaultValue={project.load_out_date?.slice(0, 16) ?? ""}
                  className="input"
                />
                <span className="mt-1 block text-xs text-muted">
                  Gear comes out, at this time — after the show.
                </span>
              </label>
            </div>
            <div className="form-grid">
              <label>
                <span className="label">Venue</span>
                <select
                  name="venue_id"
                  defaultValue={project.venue_id ?? ""}
                  className="input select"
                >
                  <option value="">— none —</option>
                  {(venues ?? []).map((venue) => (
                    <option key={venue.id} value={venue.id}>
                      {venue.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="label">Hall</span>
                <input
                  name="hall_name"
                  defaultValue={project.hall_name ?? ""}
                  maxLength={120}
                  className="input"
                />
              </label>
            </div>
            <div className="form-grid">
              <label>
                <span className="label">Address</span>
                <input
                  name="address"
                  defaultValue={project.address ?? ""}
                  maxLength={240}
                  className="input"
                />
              </label>
              <label>
                <span className="label">City</span>
                <input
                  name="city"
                  defaultValue={project.city ?? ""}
                  maxLength={120}
                  className="input"
                />
              </label>
            </div>
            <label>
              <span className="label">Google Maps link</span>
              <input
                name="gmap_url"
                defaultValue={project.gmap_url ?? ""}
                maxLength={500}
                placeholder="https://maps.google.com/… (optional)"
                className="input"
              />
            </label>
            <label>
              <span className="label">Notes</span>
              <textarea
                name="notes"
                rows={2}
                maxLength={500}
                defaultValue={project.notes ?? ""}
                className="input"
              />
            </label>
            <div className="form-actions justify-end">
              <button className="btn-primary">Save details</button>
            </div>
          </form>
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
                  <form action={removeTech}>
                    <input type="hidden" name="project_id" value={project.id} />
                    <input type="hidden" name="user_id" value={member.id} />
                    <button className="btn-small">Remove</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}

        {isPM && !frozen && (
          <form action={assignTech} className="form-section mt-4 flex gap-2">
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
        lineq={lineq}
      />
    </div>
  );
}
