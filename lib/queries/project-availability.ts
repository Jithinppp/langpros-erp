import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import {
  claimMatchesWindow,
  groupClaimsByKey,
  type AvailabilityClaim,
  type ClaimProjectRow,
  type KeyedClaimRow,
} from "@/lib/availability";
import type { HoldWindow } from "@/lib/schedule";

export type ClaimScope = {
  assetIds?: string[];
  modelIds?: string[];
  caseIds?: string[];
};
export type WindowClaims = {
  byAsset: Map<string, AvailabilityClaim[]>;
  byModel: Map<string, AvailabilityClaim[]>;
  byCase: Map<string, AvailabilityClaim[]>;
};

const CHUNK = 100;
const PROJECT_SELECT =
  "id, job_id, event_name, status, load_in_date, load_out_date, event_start_date, event_end_date, deleted_at";

function chunks<T>(items: T[], size = CHUNK): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    batches.push(items.slice(i, i + size));
  }
  return batches;
}

export async function loadClaimsForWindow(
  window: HoldWindow,
  scope: ClaimScope,
  excludeProjectId?: string | null,
): Promise<WindowClaims> {
  const supabase = await createServerClient();

  const fetchClaimRows = async (
    column: "asset_id" | "model_id" | "case_id",
    batches: (string[])[],
  ): Promise<KeyedClaimRow[]> => {
    const results = await Promise.all(
      batches.map((batch) => {
        const base = supabase
          .from("project_items")
          .select(`${column}, quantity, projects(${PROJECT_SELECT})`)
          .eq("subrent", false)
          .in(column, batch);
        const query = excludeProjectId
          ? base.neq("project_id", excludeProjectId)
          : base;
        return fetchAllRows<KeyedClaimRow>((from, to) =>
          query.order("id").range(from, to),
        );
      }),
    );
    const rows: KeyedClaimRow[] = [];
    for (const result of results) {
      if (result.error) throw result.error;
      rows.push(...result.data);
    }
    return rows;
  };

  const [assetRows, modelRows, caseRows] = await Promise.all([
    fetchClaimRows("asset_id", chunks(scope.assetIds ?? [])),
    fetchClaimRows("model_id", chunks(scope.modelIds ?? [])),
    fetchClaimRows("case_id", chunks(scope.caseIds ?? [])),
  ]);

  // A booked flight case claims the numbered units inside it for its project:
  // fold those units into the same model claims so a loose model count can't
  // book the same units twice. Units in repair/missing/retired are not part
  // of the bookable pool and never count.
  if ((scope.modelIds ?? []).length > 0) {
    const { data: bookedCases, error: bookedCasesError } =
      await fetchAllRows<{ case_id: string | null; projects: ClaimProjectRow | null }>(
        (from, to) => {
          const base = supabase
            .from("project_items")
            .select(`case_id, projects(${PROJECT_SELECT})`)
            .eq("subrent", false)
            .not("case_id", "is", null);
          const query = excludeProjectId
            ? base.neq("project_id", excludeProjectId)
            : base;
          return query.order("id").range(from, to);
        },
      );
    if (bookedCasesError) throw bookedCasesError;

    const activeCases = bookedCases.filter(
      (row): row is { case_id: string; projects: ClaimProjectRow } =>
        Boolean(row.case_id && row.projects) &&
        claimMatchesWindow({ quantity: 1, projects: row.projects }, window),
    );
    const modelSet = new Set(scope.modelIds ?? []);
    const unitResults = await Promise.all(
      chunks(activeCases.map((row) => row.case_id)).map((batch) =>
        fetchAllRows<{ case_id: string | null; model_id: string | null }>(
          (from, to) =>
            supabase
              .from("numbered_units")
              .select("case_id, model_id")
              .in("case_id", batch)
              .in("status", ["available", "checked_out"])
              .is("deleted_at", null)
              .order("id")
              .range(from, to),
        ),
      ),
    );
    const countsByCase = new Map<string, Map<string, number>>();
    for (const result of unitResults) {
      if (result.error) throw result.error;
      for (const unit of result.data) {
        if (!unit.case_id || !unit.model_id || !modelSet.has(unit.model_id)) {
          continue;
        }
        const byModel = countsByCase.get(unit.case_id) ?? new Map<string, number>();
        byModel.set(unit.model_id, (byModel.get(unit.model_id) ?? 0) + 1);
        countsByCase.set(unit.case_id, byModel);
      }
    }
    for (const row of activeCases) {
      const counts = countsByCase.get(row.case_id);
      if (!counts) continue;
      for (const [modelId, quantity] of counts) {
        modelRows.push({
          model_id: modelId,
          quantity,
          projects: row.projects,
        });
      }
    }
  }

  return {
    byAsset: groupClaimsByKey(assetRows, "asset_id", window),
    byModel: groupClaimsByKey(modelRows, "model_id", window),
    byCase: groupClaimsByKey(caseRows, "case_id", window),
  };
}
