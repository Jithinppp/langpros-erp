import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import {
  claimMatchesWindow,
  freeStock,
  mergeClaims,
  peakClaims,
  type AvailabilityClaim,
  type AvailabilityProject,
  type ClaimProjectRow,
} from "@/lib/availability";
import { matchesExact } from "@/lib/asset-search";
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

type ActiveProjectLine = {
  asset_id: string | null;
  model_id: string | null;
  case_id: string | null;
  quantity: number;
  projects: ClaimProjectRow | null;
};

type ClaimedAssetRow = {
  id: string;
  kind: string;
  model_id: string | null;
  name: string | null;
  quantity: number | null;
  status: string;
  models: { name: string | null; make: string | null } | null;
};

type SerializedAssetRow = {
  id: string;
  model_id: string | null;
  status: string;
  models: { name: string | null; make: string | null } | null;
};

type NumberedModelRow = {
  id: string;
  name: string;
  make: string | null;
};

function chunks<T>(items: T[], size = 100): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    batches.push(items.slice(i, i + size));
  }
  return batches;
}

// What active projects overlapping the period have claimed. Only claimed
// items are loaded and shown — never the whole inventory.
export async function getAvailability(
  from: string,
  to: string,
  q?: string,
  exact = false,
): Promise<AvailabilityRow[]> {
  const supabase = await createServerClient();
  const cleanQ = q?.trim().replace(/[,%()]/g, " ") || "";
  // Datetime bounds so a load-in at 10:00 on the period's last day counts.
  const periodIn = `${from}T00:00`;
  const periodOut = `${to}T23:59`;
  const periodWindow = { start: periodIn, end: periodOut };
  const matches = (...parts: (string | null | undefined)[]) => {
    if (!cleanQ) return true;
    const label = parts.filter(Boolean).join(" ");
    return exact
      ? matchesExact(label, cleanQ)
      : label.toLowerCase().includes(cleanQ.toLowerCase());
  };

  // Start from active project lines overlapping the selected period, so a
  // warehouse with thousands of assets doesn't load them all to show a few.
  const { data: projectLines, error: linesError } = await fetchAllRows<
    ActiveProjectLine
  >((rangeFrom, rangeTo) =>
    supabase
      .from("project_items")
      .select(
        "asset_id, model_id, case_id, quantity, projects!inner(id, job_id, event_name, status, load_in_date, load_out_date, event_start_date, event_end_date, deleted_at)",
      )
      .eq("subrent", false)
      .in("projects.status", ["draft", "confirmed", "prep", "on_site"])
      .is("projects.deleted_at", null)
      .order("id")
      .range(rangeFrom, rangeTo),
  );
  if (linesError) throw linesError;

  const activeLines = projectLines.filter(
    (line) =>
      line.projects &&
      claimMatchesWindow(
        { quantity: line.quantity, projects: line.projects },
        periodWindow,
      ),
  );

  const claimedAssetIds = new Set<string>();
  const claimedCaseIds = new Set<string>();
  const claimedModelIds = new Set<string>();
  for (const line of activeLines) {
    if (line.asset_id) claimedAssetIds.add(line.asset_id);
    if (line.model_id) claimedModelIds.add(line.model_id);
    if (line.case_id) claimedCaseIds.add(line.case_id);
  }

  // Units inside booked flight cases claim their numbered-unit model too.
  for (const batch of chunks([...claimedCaseIds])) {
    const { data, error } = await fetchAllRows<{
      model_id: string | null;
    }>((rangeFrom, rangeTo) =>
      supabase
        .from("numbered_units")
        .select("model_id")
        .in("case_id", batch)
        .in("status", ["available", "checked_out"])
        .is("deleted_at", null)
        .order("id")
        .range(rangeFrom, rangeTo),
    );
    if (error) throw error;
    for (const unit of data) {
      if (unit.model_id) claimedModelIds.add(unit.model_id);
    }
  }

  if (claimedAssetIds.size === 0 && claimedModelIds.size === 0) return [];

  const claimedAssets: ClaimedAssetRow[] = [];
  for (const batch of chunks([...claimedAssetIds])) {
    const { data, error } = await fetchAllRows<ClaimedAssetRow>(
      (rangeFrom, rangeTo) =>
        supabase
          .from("assets")
          .select("id, kind, model_id, name, quantity, status, models(name, make)")
          .in("id", batch)
          .is("deleted_at", null)
          .order("id")
          .range(rangeFrom, rangeTo),
    );
    if (error) throw error;
    claimedAssets.push(...data);
  }

  const modelRows: NumberedModelRow[] = [];
  for (const batch of chunks([...claimedModelIds])) {
    const { data, error } = await fetchAllRows<NumberedModelRow>(
      (rangeFrom, rangeTo) =>
        supabase
          .from("models")
          .select("id, name, make")
          .in("id", batch)
          .order("id")
          .range(rangeFrom, rangeTo),
    );
    if (error) throw error;
    modelRows.push(...data);
  }

  const unitRows: { model_id: string | null; status: string }[] = [];
  for (const batch of chunks([...claimedModelIds])) {
    const { data, error } = await fetchAllRows<{
      model_id: string | null;
      status: string;
    }>((rangeFrom, rangeTo) =>
      supabase
        .from("numbered_units")
        .select("model_id, status")
        .in("model_id", batch)
        .is("deleted_at", null)
        .order("id")
        .range(rangeFrom, rangeTo),
    );
    if (error) throw error;
    unitRows.push(...data);
  }

  const serializedClaimedModelIds = new Set<string>();
  for (const asset of claimedAssets) {
    if (asset.kind === "serialized" && asset.model_id) {
      serializedClaimedModelIds.add(asset.model_id);
    }
  }
  const serializedRows: SerializedAssetRow[] = [];
  for (const batch of chunks([...serializedClaimedModelIds])) {
    const { data, error } = await fetchAllRows<SerializedAssetRow>(
      (rangeFrom, rangeTo) =>
        supabase
          .from("assets")
          .select("id, model_id, status, models(name, make)")
          .eq("kind", "serialized")
          .is("parent_kit_id", null)
          .is("deleted_at", null)
          .in("model_id", batch)
          .order("id")
          .range(rangeFrom, rangeTo),
    );
    if (error) throw error;
    serializedRows.push(...data);
  }

  const totals = new Map<
    string,
    { total: number; unavailable: number; outNow: number }
  >();
  for (const row of unitRows) {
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
    .filter((model) => matches(model.make, model.name))
    .map((model) => ({
      model,
      total: totals.get(model.id)?.total ?? 0,
      unavailable: totals.get(model.id)?.unavailable ?? 0,
      outNow: totals.get(model.id)?.outNow ?? 0,
    }));

  const bulkHits = claimedAssets.filter(
    (asset) => asset.kind === "bulk" && matches(asset.name, asset.models?.make),
  );
  const bulkIds = bulkHits.map((bulk) => bulk.id);

  const modelById = new Map(modelRows.map((model) => [model.id, model]));
  const serializedByModel = new Map<
    string,
    {
      name: string;
      make: string | null;
      assets: SerializedAssetRow[];
    }
  >();
  for (const asset of serializedRows) {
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
    .filter(([, group]) => matches(group.make, group.name))
    .map(([modelId, group]) => ({ modelId, ...group }));
  const serializedAssetIds = serializedModels.flatMap((group) =>
    group.assets.map((asset) => asset.id),
  );

  const modelIds = unitStats
    .filter((stat) => stat.total > 0)
    .map((stat) => stat.model.id);
  const claims = await loadClaimsForWindow(
    periodWindow,
    { assetIds: [...bulkIds, ...serializedAssetIds], modelIds },
  );

  // Project details for the hover cards on each claim.
  const projectIds = [
    ...new Set(
      [...claims.byAsset.values(), ...claims.byModel.values()]
        .flat()
        .map((claim) => claim.projectId),
    ),
  ];
  const projectById = new Map<string, AvailabilityProject>();
  if (projectIds.length > 0) {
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
    const projectRows: ProjectDetailRow[] = [];
    for (const batch of chunks(projectIds)) {
      const { data, error } = await supabase
        .from("projects")
        .select(
          "id, job_id, status, event_name, event_start_date, event_end_date, load_in_date, load_out_date, hall_name, address, city, created_by, clients(name), venues(name)",
        )
        .in("id", batch);
      if (error) throw error;
      projectRows.push(...((data ?? []) as unknown as ProjectDetailRow[]));
    }
    const assignments: { project_id: string; user_id: string }[] = [];
    for (const batch of chunks(projectIds)) {
      const { data, error } = await supabase
        .from("project_assignments")
        .select("project_id, user_id")
        .in("project_id", batch);
      if (error) throw error;
      assignments.push(
        ...((data ?? []) as { project_id: string; user_id: string }[]),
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
    for (const batch of chunks([...userIds])) {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", batch);
      if (error) throw error;
      for (const row of (data ?? []) as {
        id: string;
        full_name: string | null;
      }[]) {
        if (row.full_name) names.set(row.id, row.full_name);
      }
    }
    for (const row of projectRows) {
      projectById.set(row.id, {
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
  }
  const withProject = (claim: AvailabilityClaim): AvailabilityClaim => ({
    ...claim,
    project: projectById.get(claim.projectId) ?? null,
  });

  const rows: AvailabilityRow[] = [];
  const period = periodWindow;

  for (const stat of unitStats) {
    if (stat.total === 0) continue;
    const modelClaims = (claims.byModel.get(stat.model.id) ?? []).map(
      withProject,
    );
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
    const bulkClaims = (claims.byAsset.get(bulk.id) ?? []).map(withProject);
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
    ).map(withProject);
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
      free: freeStock(total, unavailable, peak, outNow, includesToday),
    });
  }

  // Only items actually assigned to active projects in this period.
  return rows.filter((row) => row.claims.length > 0);
}
