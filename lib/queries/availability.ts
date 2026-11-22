import { createServerClient } from "@/lib/supabase/server";
import { windowsOverlap } from "@/lib/schedule";
import type { ProjectStatus } from "@/lib/types";

export type AvailabilityClaim = {
  jobId: string;
  loadIn: string | null;
  loadOut: string | null;
  quantity: number;
};

export type AvailabilityRow = {
  id: string;
  kind: "units" | "bulk";
  label: string;
  make: string | null;
  total: number;
  outNow: number;
  claims: AvailabilityClaim[];
  free: number;
};

type ClaimRow = {
  quantity: number;
  projects: {
    job_id: string;
    status: ProjectStatus;
    load_in_date: string | null;
    load_out_date: string | null;
  } | null;
};

const active = (status: ProjectStatus) =>
  status !== "completed" && status !== "cancelled";

// What every active project overlapping the period has claimed of an item.
// Sub-rent lines are skipped: rented-in stock never touches the warehouse.
export async function getAvailability(
  from: string,
  to: string,
  q?: string,
): Promise<AvailabilityRow[]> {
  const supabase = await createServerClient();
  const cleanQ = q?.trim().replace(/[,%()]/g, " ") || "";
  // Datetime bounds so a load-in at 10:00 on the period's last day counts.
  const periodIn = `${from}T00:00`;
  const periodOut = `${to}T23:59`;

  const [{ data: modelData }, { data: assetData }] = await Promise.all([
    supabase
      .from("models")
      .select("id, name, make")
      .order("name")
      .limit(200),
    supabase
      .from("assets")
      .select("id, name, quantity, models(make)")
      .eq("kind", "bulk")
      .order("name")
      .limit(200),
  ]);

  const models = (modelData ?? []) as {
    id: string;
    name: string;
    make: string | null;
  }[];
  const bulks = (assetData ?? []) as unknown as {
    id: string;
    name: string | null;
    quantity: number | null;
    models: { make: string | null } | null;
  }[];

  const matches = (label: string) =>
    !cleanQ || label.toLowerCase().includes(cleanQ.toLowerCase());

  const unitStats = await Promise.all(
    models
      .filter((model) =>
        matches([model.make, model.name].filter(Boolean).join(" ")),
      )
      .map(async (model) => {
        const [{ count: total }, { count: outNow }] = await Promise.all([
          supabase
            .from("numbered_units")
            .select("id", { head: true, count: "exact" })
            .eq("model_id", model.id)
            .is("deleted_at", null),
          supabase
            .from("numbered_units")
            .select("id", { head: true, count: "exact" })
            .eq("model_id", model.id)
            .eq("status", "checked_out")
            .is("deleted_at", null),
        ]);
        return { model, total: total ?? 0, outNow: outNow ?? 0 };
      }),
  );

  const modelIds = unitStats.filter((s) => s.total > 0).map((s) => s.model.id);
  const bulkHits = bulks.filter((bulk) =>
    matches([bulk.name, bulk.models?.make].filter(Boolean).join(" ")),
  );
  const bulkIds = bulkHits.map((bulk) => bulk.id);

  const [modelClaims, bulkClaims] = await Promise.all([
    modelIds.length > 0
      ? supabase
          .from("project_items")
          .select(
            "model_id, quantity, projects(job_id, status, load_in_date, load_out_date)",
          )
          .eq("subrent", false)
          .in("model_id", modelIds)
      : Promise.resolve({ data: null }),
    bulkIds.length > 0
      ? supabase
          .from("project_items")
          .select(
            "asset_id, quantity, projects(job_id, status, load_in_date, load_out_date)",
          )
          .eq("subrent", false)
          .in("asset_id", bulkIds)
      : Promise.resolve({ data: null }),
  ]);

  // Rows come from either the model or the asset claims query; the id
  // column present tells them apart.
  const claimsBy = (rows: unknown[] | null) => {
    const map = new Map<string, AvailabilityClaim[]>();
    for (const raw of rows ?? []) {
      const row = raw as ClaimRow & {
        model_id?: string | null;
        asset_id?: string | null;
      };
      const id = row.model_id ?? row.asset_id ?? undefined;
      if (id == null) continue;
      if (
        !id ||
        !row.projects ||
        !active(row.projects.status) ||
        !windowsOverlap(
          periodIn,
          periodOut,
          row.projects.load_in_date,
          row.projects.load_out_date,
        )
      )
        continue;
      const list = map.get(id) ?? [];
      list.push({
        jobId: row.projects.job_id,
        loadIn: row.projects.load_in_date,
        loadOut: row.projects.load_out_date,
        quantity: row.quantity,
      });
      map.set(id, list);
    }
    return map;
  };

  const modelClaimMap = claimsBy(modelClaims.data);
  const bulkClaimMap = claimsBy(bulkClaims.data);

  const rows: AvailabilityRow[] = [];

  for (const stat of unitStats) {
    if (stat.total === 0) continue;
    const claims = modelClaimMap.get(stat.model.id) ?? [];
    rows.push({
      id: stat.model.id,
      kind: "units",
      label: stat.model.name,
      make: stat.model.make,
      total: stat.total,
      outNow: stat.outNow,
      claims,
      free: stat.total - claims.reduce((sum, claim) => sum + claim.quantity, 0),
    });
  }

  for (const bulk of bulkHits) {
    const claims = bulkClaimMap.get(bulk.id) ?? [];
    if ((bulk.quantity ?? 0) === 0 && claims.length === 0) continue;
    rows.push({
      id: bulk.id,
      kind: "bulk",
      label: bulk.name ?? "Bulk item",
      make: bulk.models?.make ?? null,
      total: bulk.quantity ?? 0,
      outNow: 0,
      claims,
      free: (bulk.quantity ?? 0) - claims.reduce((sum, c) => sum + c.quantity, 0),
    });
  }

  return rows;
}
