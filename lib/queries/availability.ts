import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { windowsOverlap } from "@/lib/schedule";
import { companyDay } from "@/lib/when";
import { freeStock } from "@/lib/availability";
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
  /** Owned units that cannot be booked: in repair, missing or retired. */
  unavailable: number;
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

  const [models, bulks, unitRows] = await Promise.all([
    fetchAllRows<{ id: string; name: string; make: string | null }>(
      (rangeFrom, rangeTo) =>
        supabase
          .from("models")
          .select("id, name, make")
          .order("name")
          .order("id")
          .range(rangeFrom, rangeTo),
    ),
    fetchAllRows<{
      id: string;
      name: string | null;
      quantity: number | null;
      status: string;
      models: { make: string | null } | null;
    }>((rangeFrom, rangeTo) =>
      supabase
        .from("assets")
        .select("id, name, quantity, models(make)")
        .eq("kind", "bulk")
        .order("name")
        .order("id")
        .range(rangeFrom, rangeTo),
    ),
    // Every live unit's model and status in one pass — counting per model
    // in the database would be two round-trips per model.
    fetchAllRows<{ model_id: string | null; status: string }>(
      (rangeFrom, rangeTo) =>
        supabase
          .from("numbered_units")
          .select("model_id, status")
          .is("deleted_at", null)
          .order("id")
          .range(rangeFrom, rangeTo),
    ),
  ]);

  const modelRows = models.data;
  const bulkRows = bulks.data;

  const matches = (label: string) =>
    !cleanQ || label.toLowerCase().includes(cleanQ.toLowerCase());

  const totals = new Map<
    string,
    { total: number; unavailable: number; outNow: number }
  >();
  for (const row of unitRows.data) {
    if (!row.model_id) continue;
    const stat =
      totals.get(row.model_id) ?? { total: 0, unavailable: 0, outNow: 0 };
    stat.total += 1;
    if (row.status === "checked_out") stat.outNow += 1;
    else if (
      row.status === "in_repair" ||
      row.status === "missing" ||
      row.status === "retired"
    )
      stat.unavailable += 1;
    totals.set(row.model_id, stat);
  }

  const today = companyDay();
  const includesToday = from <= today && today <= to;

  const unitStats = modelRows
    .filter((model) =>
      matches([model.make, model.name].filter(Boolean).join(" ")),
    )
    .map((model) => ({
      model,
      total: totals.get(model.id)?.total ?? 0,
      unavailable: totals.get(model.id)?.unavailable ?? 0,
      outNow: totals.get(model.id)?.outNow ?? 0,
    }));

  const modelIds = unitStats.filter((s) => s.total > 0).map((s) => s.model.id);
  const bulkHits = bulkRows.filter((bulk) =>
    matches([bulk.name, bulk.models?.make].filter(Boolean).join(" ")),
  );
  const bulkIds = bulkHits.map((bulk) => bulk.id);

  const [modelClaims, bulkClaims] = await Promise.all([
    modelIds.length > 0
      ? fetchAllRows<ClaimRow & { model_id: string | null }>((from, to) =>
          supabase
            .from("project_items")
            .select(
              "model_id, quantity, projects(job_id, status, load_in_date, load_out_date)",
            )
            .eq("subrent", false)
            .in("model_id", modelIds)
            .order("id")
            .range(from, to),
        )
      : Promise.resolve({ data: [] as ClaimRow[] }),
    bulkIds.length > 0
      ? fetchAllRows<ClaimRow & { asset_id: string | null }>((from, to) =>
          supabase
            .from("project_items")
            .select(
              "asset_id, quantity, projects(job_id, status, load_in_date, load_out_date)",
            )
            .eq("subrent", false)
            .in("asset_id", bulkIds)
            .order("id")
            .range(from, to),
        )
      : Promise.resolve({ data: [] as ClaimRow[] }),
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
    const claimed = claims.reduce((sum, claim) => sum + claim.quantity, 0);
    rows.push({
      id: stat.model.id,
      kind: "units",
      label: stat.model.name,
      make: stat.model.make,
      total: stat.total,
      unavailable: stat.unavailable,
      outNow: stat.outNow,
      claims,
      free: freeStock(
        stat.total,
        stat.unavailable,
        claimed,
        stat.outNow,
        includesToday,
      ),
    });
  }

  for (const bulk of bulkHits) {
    const claims = bulkClaimMap.get(bulk.id) ?? [];
    if ((bulk.quantity ?? 0) === 0 && claims.length === 0) continue;
    const total = bulk.quantity ?? 0;
    // Bulk stock in repair/missing/retired is not bookable either.
    const unavailable = bulk.status === "available" ? 0 : total;
    rows.push({
      id: bulk.id,
      kind: "bulk",
      label: bulk.name ?? "Bulk item",
      make: bulk.models?.make ?? null,
      total,
      unavailable,
      outNow: 0,
      claims,
      free:
        total -
        unavailable -
        claims.reduce((sum, c) => sum + c.quantity, 0),
    });
  }

  return rows;
}
