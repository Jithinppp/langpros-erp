import type { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";

type Supabase = Awaited<ReturnType<typeof createServerClient>>;

export type ProjectCaseUnit = {
  id: string;
  case_id: string | null;
  model_id: string | null;
  status: string;
  models: { name: string | null; make: string | null } | null;
};

// Non-deleted numbered units currently living in the given flight cases.
export async function loadCaseUnits(
  supabase: Supabase,
  caseIds: string[],
): Promise<ProjectCaseUnit[]> {
  const ids = [...new Set(caseIds.filter(Boolean))];
  if (ids.length === 0) return [];
  const rows: ProjectCaseUnit[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const batch = ids.slice(i, i + 100);
    const { data, error } = await fetchAllRows<ProjectCaseUnit>((from, to) =>
      supabase
        .from("numbered_units")
        .select("id, case_id, model_id, status, models(name, make)")
        .in("case_id", batch)
        .is("deleted_at", null)
        .order("id")
        .order("case_id")
        .range(from, to),
    );
    if (error) throw error;
    rows.push(...data);
  }
  return rows;
}

export async function loadProjectCaseUnits(
  supabase: Supabase,
  projectId: string,
): Promise<ProjectCaseUnit[]> {
  const { data, error } = await supabase
    .from("project_items")
    .select("case_id")
    .eq("project_id", projectId)
    .not("case_id", "is", null);
  if (error) throw error;
  const ids = ((data ?? []) as { case_id: string | null }[])
    .map((row) => row.case_id)
    .filter((id): id is string => Boolean(id));
  return loadCaseUnits(supabase, ids);
}
