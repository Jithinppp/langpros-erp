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

function chunks(ids: string[]): string[][] {
  const unique = [...new Set(ids)];
  const batches: string[][] = [];
  for (let i = 0; i < unique.length; i += CHUNK) {
    batches.push(unique.slice(i, i + CHUNK));
  }
  return batches;
}

export async function loadClaimsForWindow(
  window: HoldWindow,
  scope: ClaimScope,
  excludeProjectId?: string | null,
): Promise<WindowClaims> {
  const supabase = await createServerClient();
  const assetRows: KeyedClaimRow[] = [];
  const modelRows: KeyedClaimRow[] = [];
  const caseRows: KeyedClaimRow[] = [];

  for (const batch of chunks(scope.assetIds ?? [])) {
    const { data, error } = await fetchAllRows<KeyedClaimRow>((from, to) => {
      const base = supabase
        .from("project_items")
        .select(
          "asset_id, quantity, projects(id, job_id, event_name, status, load_in_date, load_out_date, event_start_date, event_end_date, deleted_at)",
        )
        .eq("subrent", false)
        .in("asset_id", batch);
      const query = excludeProjectId
        ? base.neq("project_id", excludeProjectId)
        : base;
      return query.order("id").range(from, to);
    });
    if (error) throw error;
    assetRows.push(...data);
  }

  for (const batch of chunks(scope.modelIds ?? [])) {
    const { data, error } = await fetchAllRows<KeyedClaimRow>((from, to) => {
      const base = supabase
        .from("project_items")
        .select(
          "model_id, quantity, projects(id, job_id, event_name, status, load_in_date, load_out_date, event_start_date, event_end_date, deleted_at)",
        )
        .eq("subrent", false)
        .in("model_id", batch);
      const query = excludeProjectId
        ? base.neq("project_id", excludeProjectId)
        : base;
      return query.order("id").range(from, to);
    });
    if (error) throw error;
    modelRows.push(...data);
  }

  for (const batch of chunks(scope.caseIds ?? [])) {
    const { data, error } = await fetchAllRows<KeyedClaimRow>((from, to) => {
      const base = supabase
        .from("project_items")
        .select(
          "case_id, quantity, projects(id, job_id, event_name, status, load_in_date, load_out_date, event_start_date, event_end_date, deleted_at)",
        )
        .eq("subrent", false)
        .in("case_id", batch);
      const query = excludeProjectId
        ? base.neq("project_id", excludeProjectId)
        : base;
      return query.order("id").range(from, to);
    });
    if (error) throw error;
    caseRows.push(...data);
  }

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
            .select(
              "case_id, projects(id, job_id, event_name, status, load_in_date, load_out_date, event_start_date, event_end_date, deleted_at)",
            )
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
        claimMatchesWindow(
          { quantity: 1, projects: row.projects },
          window,
        ),
    );
    const modelSet = new Set(scope.modelIds ?? []);
    const countsByCase = new Map<string, Map<string, number>>();
    for (const batch of chunks(activeCases.map((row) => row.case_id))) {
      const { data: units, error: unitsError } = await fetchAllRows<{
        case_id: string | null;
        model_id: string | null;
      }>((from, to) =>
        supabase
          .from("numbered_units")
          .select("case_id, model_id")
          .in("case_id", batch)
          .in("status", ["available", "checked_out"])
          .is("deleted_at", null)
          .order("id")
          .range(from, to),
      );
      if (unitsError) throw unitsError;
      for (const unit of units) {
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
