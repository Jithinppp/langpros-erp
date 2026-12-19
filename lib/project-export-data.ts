import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { companyDay, formatDate } from "@/lib/when";
import {
  buildEquipmentRows,
  buildProjectDetails,
  type ExportLine,
  type ExportProject,
  type ProjectExportData,
} from "./project-export";

export async function loadProjectExport(
  id: string,
): Promise<ProjectExportData | null> {
  const supabase = await createServerClient();

  const { data: raw, error: projectError } = await supabase
    .from("projects")
    .select(
      "id, job_id, status, event_name, event_start_date, event_end_date, load_in_date, load_out_date, hall_name, address, city, notes, created_by, clients(name), project_types(name), venues(name)",
    )
    .eq("id", id)
    .maybeSingle();
  if (projectError) throw projectError;
  if (!raw) return null;
  const project = raw as unknown as ExportProject & {
    created_by: string | null;
  };

  const [
    { data: assignments, error: assignmentsError },
    { data: items, error: itemsError },
  ] = await Promise.all([
    supabase
      .from("project_assignments")
      .select("user_id")
      .eq("project_id", id),
    fetchAllRows<ExportLine>((from, to) =>
      supabase
        .from("project_items")
        .select(
          "quantity, subrent, asset_id, model_id, assets(asset_tag, name, kind, model_id, models(name, make)), models(name, make), suppliers(name)",
        )
        .eq("project_id", id)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
  ]);
  if (assignmentsError) throw assignmentsError;
  if (itemsError) throw itemsError;

  const crewIds = (assignments ?? []).map((row) => row.user_id);
  const [
    { data: crewRows, error: crewError },
    { data: pmRow, error: pmError },
  ] = await Promise.all([
    crewIds.length > 0
      ? supabase.from("profiles").select("full_name").in("id", crewIds)
      : Promise.resolve({ data: [] as { full_name: string | null }[], error: null }),
    project.created_by
      ? supabase
          .from("profiles")
          .select("full_name")
          .eq("id", project.created_by)
          .single()
      : Promise.resolve({
          data: null as { full_name: string | null } | null,
          error: null,
        }),
  ]);
  if (crewError) throw crewError;
  if (pmError) throw pmError;

  const crew = (crewRows ?? [])
    .map((row) => row.full_name ?? "")
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
  const pmName = pmRow?.full_name ?? null;

  return {
    jobId: project.job_id,
    eventName: project.event_name,
    status: project.status,
    generatedOn: formatDate(new Date().toISOString()) ?? companyDay(),
    details: buildProjectDetails(project, pmName, crew),
    equipment: buildEquipmentRows(items),
  };
}
