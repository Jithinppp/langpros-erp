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
import { loadCaseUnits } from "./queries/project-cases";
import { summarizeCaseUnits } from "./project-cases";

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
    fetchAllRows<
      ExportLine & {
        case_id: string | null;
        unit_cases: { code: string | null; name: string | null } | null;
      }
    >((from, to) =>
      supabase
        .from("project_items")
        .select(
          "quantity, subrent, asset_id, model_id, case_id, unit_cases(code, name), assets(asset_tag, name, kind, model_id, models(name, make)), models(name, make), suppliers(name)",
        )
        .eq("project_id", id)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
  ]);
  if (assignmentsError) throw assignmentsError;
  if (itemsError) throw itemsError;

  // A booked flight case exports as one numbered line per model inside it,
  // matching the grouped model totals on screen.
  const caseIds = [
    ...new Set(
      (items ?? [])
        .map((item) => item.case_id)
        .filter((caseId): caseId is string => Boolean(caseId)),
    ),
  ];
  const caseUnits = caseIds.length ? await loadCaseUnits(supabase, caseIds) : [];
  const unitsByCase = new Map<string, typeof caseUnits>();
  for (const unit of caseUnits) {
    if (!unit.case_id) continue;
    const list = unitsByCase.get(unit.case_id) ?? [];
    list.push(unit);
    unitsByCase.set(unit.case_id, list);
  }
  const expandedItems: ExportLine[] = [];
  for (const item of items ?? []) {
    if (!item.case_id) {
      expandedItems.push(item);
      continue;
    }
    for (const row of summarizeCaseUnits(unitsByCase.get(item.case_id) ?? [])) {
      expandedItems.push({
        quantity: row.quantity,
        subrent: false,
        asset_id: null,
        model_id: row.modelId,
        assets: null,
        models: { name: row.label, make: row.make },
        suppliers: null,
      });
    }
  }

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
    equipment: buildEquipmentRows(expandedItems),
  };
}
