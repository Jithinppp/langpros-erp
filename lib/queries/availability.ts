import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import {
  freeStock,
  mergeClaims,
  peakClaims,
  type AvailabilityClaim,
} from "@/lib/availability";
import { loadClaimsForWindow } from "@/lib/queries/project-availability";
import { companyDay } from "@/lib/when";

export type AvailabilityRow = {
  id: string;
  kind: "units" | "bulk" | "serialized";
  label: string;
  make: string | null;
  total: number;
  /** Owned units that cannot be booked: in repair, missing or retired. */
  unavailable: number;
  outNow: number;
  claims: AvailabilityClaim[];
  /** Highest quantity claimed at the same moment anywhere in the period. */
  peak: number;
  free: number;
};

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

  const [models, bulks, unitRows, serializedRows] = await Promise.all([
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
        .select("id, name, quantity, status, models(make)")
        .eq("kind", "bulk")
        .is("deleted_at", null)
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
    fetchAllRows<{
      id: string;
      model_id: string | null;
      status: string;
      models: { name: string; make: string | null } | null;
    }>((rangeFrom, rangeTo) =>
      supabase
        .from("assets")
        .select("id, model_id, status, models(name, make)")
        .eq("kind", "serialized")
        .is("parent_kit_id", null)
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

  const bulkHits = bulkRows.filter((bulk) =>
    matches([bulk.name, bulk.models?.make].filter(Boolean).join(" ")),
  );
  const bulkIds = bulkHits.map((bulk) => bulk.id);

  const modelById = new Map(modelRows.map((model) => [model.id, model]));
  const serializedByModel = new Map<
    string,
    {
      name: string;
      make: string | null;
      assets: typeof serializedRows.data;
    }
  >();
  for (const asset of serializedRows.data) {
    if (!asset.model_id) continue;
    const group = serializedByModel.get(asset.model_id) ?? {
      name:
        modelById.get(asset.model_id)?.name ??
        asset.models?.name ??
        "Serialized item",
      make:
        modelById.get(asset.model_id)?.make ?? asset.models?.make ?? null,
      assets: [],
    };
    group.assets.push(asset);
    serializedByModel.set(asset.model_id, group);
  }
  const serializedModels = [...serializedByModel.entries()]
    .filter(([, group]) =>
      matches([group.make, group.name].filter(Boolean).join(" ")),
    )
    .map(([modelId, group]) => ({ modelId, ...group }));

  const serializedAssetIds = serializedModels.flatMap((group) =>
    group.assets.map((asset) => asset.id),
  );

  const modelIds = unitStats.filter((s) => s.total > 0).map((s) => s.model.id);
  const claims = await loadClaimsForWindow(
    { start: periodIn, end: periodOut },
    { assetIds: [...bulkIds, ...serializedAssetIds], modelIds },
  );

  const rows: AvailabilityRow[] = [];
  const period = { start: periodIn, end: periodOut };

  for (const stat of unitStats) {
    if (stat.total === 0) continue;
    const modelClaims = claims.byModel.get(stat.model.id) ?? [];
    const peak = peakClaims(modelClaims, period);
    rows.push({
      id: stat.model.id,
      kind: "units",
      label: stat.model.name,
      make: stat.model.make,
      total: stat.total,
      unavailable: stat.unavailable,
      outNow: stat.outNow,
      claims: modelClaims,
      peak,
      free: freeStock(
        stat.total,
        stat.unavailable,
        peak,
        stat.outNow,
        includesToday,
      ),
    });
  }

  for (const bulk of bulkHits) {
    const bulkClaims = claims.byAsset.get(bulk.id) ?? [];
    if ((bulk.quantity ?? 0) === 0 && bulkClaims.length === 0) continue;
    const total = bulk.quantity ?? 0;
    // Bulk stock in repair/missing/retired is not bookable; checked-out bulk
    // stock is handled by its count checkouts, not by wiping the whole line.
    const unavailable =
      bulk.status === "in_repair" ||
      bulk.status === "missing" ||
      bulk.status === "retired"
        ? total
        : 0;
    const peak = peakClaims(bulkClaims, period);
    rows.push({
      id: bulk.id,
      kind: "bulk",
      label: bulk.name ?? "Bulk item",
      make: bulk.models?.make ?? null,
      total,
      unavailable,
      outNow: 0,
      claims: bulkClaims,
      peak,
      free: total - unavailable - peak,
    });
  }

  for (const group of serializedModels) {
    const total = group.assets.length;
    const unavailable = group.assets.filter(
      (asset) =>
        asset.status === "in_repair" ||
        asset.status === "missing" ||
        asset.status === "retired",
    ).length;
    const outNow = group.assets.filter(
      (asset) => asset.status === "checked_out",
    ).length;
    const modelClaims = mergeClaims(
      ...group.assets.map((asset) => claims.byAsset.get(asset.id) ?? []),
    );
    const peak = peakClaims(modelClaims, period);
    rows.push({
      id: group.modelId,
      kind: "serialized",
      label: group.name,
      make: group.make,
      total,
      unavailable,
      outNow,
      claims: modelClaims,
      peak,
      free: freeStock(
        total,
        unavailable,
        peak,
        outNow,
        includesToday,
      ),
    });
  }

  return rows;
}
