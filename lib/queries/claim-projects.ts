import type { createServerClient } from "@/lib/supabase/server";
import type { AvailabilityProject } from "@/lib/availability";

type Supabase = Awaited<ReturnType<typeof createServerClient>>;

function chunks<T>(items: T[], size = 100): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    batches.push(items.slice(i, i + size));
  }
  return batches;
}

// Project details for claim hover cards, loaded once per set of projects.
export async function loadClaimProjects(
  supabase: Supabase,
  projectIds: string[],
): Promise<Map<string, AvailabilityProject>> {
  const unique = [...new Set(projectIds)];
  const byId = new Map<string, AvailabilityProject>();
  if (unique.length === 0) return byId;

  type ProjectDetailRow = {
    id: string;
    job_id: string;
    status: string;
    event_name: string | null;
    event_start_date: string | null;
    event_end_date: string | null;
    load_in_date: string | null;
    load_out_date: string | null;
    hall_name: string | null;
    address: string | null;
    city: string | null;
    created_by: string | null;
    clients: { name: string | null } | null;
    venues: { name: string | null } | null;
  };

  const [projectResults, assignmentResults] = await Promise.all([
    Promise.all(
      chunks(unique).map((batch) =>
        supabase
          .from("projects")
          .select(
            "id, job_id, status, event_name, event_start_date, event_end_date, load_in_date, load_out_date, hall_name, address, city, created_by, clients(name), venues(name)",
          )
          .in("id", batch),
      ),
    ),
    Promise.all(
      chunks(unique).map((batch) =>
        supabase
          .from("project_assignments")
          .select("project_id, user_id")
          .in("project_id", batch),
      ),
    ),
  ]);
  const projectRows: ProjectDetailRow[] = [];
  for (const result of projectResults) {
    if (result.error) throw result.error;
    projectRows.push(...((result.data ?? []) as unknown as ProjectDetailRow[]));
  }
  const assignments: { project_id: string; user_id: string }[] = [];
  for (const result of assignmentResults) {
    if (result.error) throw result.error;
    assignments.push(
      ...((result.data ?? []) as { project_id: string; user_id: string }[]),
    );
  }

  const crewByProject = new Map<string, string[]>();
  const userIds = new Set<string>();
  for (const row of projectRows) {
    if (row.created_by) userIds.add(row.created_by);
  }
  for (const row of assignments) {
    userIds.add(row.user_id);
    const list = crewByProject.get(row.project_id) ?? [];
    list.push(row.user_id);
    crewByProject.set(row.project_id, list);
  }

  const names = new Map<string, string>();
  const profileResults = await Promise.all(
    chunks([...userIds]).map((batch) =>
      supabase.from("profiles").select("id, full_name").in("id", batch),
    ),
  );
  for (const result of profileResults) {
    if (result.error) throw result.error;
    for (const row of (result.data ?? []) as {
      id: string;
      full_name: string | null;
    }[]) {
      if (row.full_name) names.set(row.id, row.full_name);
    }
  }

  for (const row of projectRows) {
    byId.set(row.id, {
      id: row.id,
      jobId: row.job_id,
      status: row.status,
      eventName: row.event_name,
      eventStartDate: row.event_start_date,
      eventEndDate: row.event_end_date,
      loadIn: row.load_in_date,
      loadOut: row.load_out_date,
      venueName: row.venues?.name ?? null,
      hallName: row.hall_name,
      address: row.address,
      city: row.city,
      clientName: row.clients?.name ?? null,
      pmName: row.created_by ? (names.get(row.created_by) ?? null) : null,
      crew: (crewByProject.get(row.id) ?? [])
        .map((id) => names.get(id))
        .filter((name): name is string => Boolean(name))
        .sort((a, b) => a.localeCompare(b)),
    });
  }
  return byId;
}
