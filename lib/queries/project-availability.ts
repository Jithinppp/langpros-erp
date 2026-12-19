import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import {
  groupClaimsByKey,
  type AvailabilityClaim,
  type KeyedClaimRow,
} from "@/lib/availability";
import type { HoldWindow } from "@/lib/schedule";

export type ClaimScope = { assetIds?: string[]; modelIds?: string[] };
export type WindowClaims = {
  byAsset: Map<string, AvailabilityClaim[]>;
  byModel: Map<string, AvailabilityClaim[]>;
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

  for (const batch of chunks(scope.assetIds ?? [])) {
    const { data, error } = await fetchAllRows<KeyedClaimRow>((from, to) => {
      const base = supabase
        .from("project_items")
        .select(
          "asset_id, quantity, projects(id, job_id, event_name, status, load_in_date, load_out_date, event_start_date, event_end_date)",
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
          "model_id, quantity, projects(id, job_id, event_name, status, load_in_date, load_out_date, event_start_date, event_end_date)",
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

  return {
    byAsset: groupClaimsByKey(assetRows, "asset_id", window),
    byModel: groupClaimsByKey(modelRows, "model_id", window),
  };
}
