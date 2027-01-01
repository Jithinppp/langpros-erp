import EmptyState from "@/components/empty-state";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import GearAddTable, { type GearAddRow } from "@/components/gear-add-table";
import GearAddSection from "@/components/gear-add-section";
import { areaHref, type Area } from "@/lib/area";
import SubrentAddForm from "@/components/subrent-add-form";
import Pagination from "@/components/pagination";
import { holdWindow } from "@/lib/schedule";
import {
  addableFree,
  claimedQuantity,
  mergeClaims,
  type AvailabilityClaim,
} from "@/lib/availability";
import { loadClaimProjects } from "@/lib/queries/claim-projects";
import { loadClaimsForWindow } from "@/lib/queries/project-availability";
import { summarizeCaseUnits } from "@/lib/project-cases";
import type { ProjectCaseUnit } from "@/lib/queries/project-cases";
import { groupSerializedAssets } from "@/lib/serialized-grouping";
import type { ProjectStatus } from "@/lib/types";
import type { LineRow } from "./gear";

// The Add-gear browser: the warehouse-wide catalog, availability claims and
// sub-rent inventory behind the gear list. Deliberately a separate async
// component so the gear list streams and revalidates first — this part is
// the slow tail (thousands of rows), wrapped in <Suspense> by the parent.

type AssetHit = {
  id: string;
  asset_tag: string | null;
  name: string | null;
  kind: string;
  model_id: string | null;
  quantity: number;
  status: string;
  category_id: string | null;
  models: {
    name: string | null;
    make: string | null;
    category_id?: string | null;
    weight_kg: number | null;
    dimensions: string | null;
    day_rate: number | null;
    replacement_cost: number | null;
  } | null;
};

type ModelHit = {
  id: string;
  name: string;
  make: string | null;
  category_id: string;
  weight_kg: number | null;
  dimensions: string | null;
  day_rate: number | null;
  replacement_cost: number | null;
};

type CaseHit = { id: string; code: string; name: string };

type CaseUnitHit = {
  id: string;
  case_id: string | null;
  model_id: string | null;
  status: string;
  models: {
    name: string | null;
    make: string | null;
    category_id?: string | null;
  } | null;
};

type KitHit = {
  id: string;
  name: string;
  category_id: string;
  categories: { name: string | null; parent_id: string | null } | null;
};

type KitItemHit = {
  kit_id: string;
  asset_id: string;
  assets: {
    id: string;
    asset_tag: string | null;
    name: string | null;
    kind: string;
    status: string;
    deleted_at: string | null;
    models: { name: string | null; make: string | null } | null;
  } | null;
};

type SubrentInventoryItem = {
  id: string;
  model_id: string;
  quantity: number;
  rental_rate: number | null;
  supplier_id: string | null;
  industry_details: string | null;
  status: string;
  models: { name: string | null; make: string | null } | null;
  suppliers: { name: string | null } | null;
};

type CategoryRow = {
  id: string;
  parent_id: string | null;
  name: string;
};

const active = (status: ProjectStatus) =>
  status !== "completed" && status !== "cancelled";

function chunksOf<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export default async function AddGearBrowser({
  project,
  area,
  isPM,
  cat,
  lineq,
  lines,
  categories,
  ownCaseUnits,
  page,
  kpage,
  bpage,
  npage,
  lpage,
  mode = "add",
}: {
  project: {
    id: string;
    job_id: string;
    event_name: string | null;
    status: ProjectStatus;
    load_in_date: string | null;
    load_out_date: string | null;
    event_start_date: string | null;
    event_end_date: string | null;
  };
  area: Area;
  isPM: boolean;
  cat?: string;
  lineq?: string;
  lines: LineRow[];
  categories: CategoryRow[];
  ownCaseUnits: ProjectCaseUnit[];
  page?: string;
  kpage?: string;
  bpage?: string;
  npage?: string;
  lpage?: string;
  mode?: "add" | "propose";
}) {
  const supabase = await createServerClient();
  const cleanQ = lineq?.trim().replace(/[,%()]/g, " ") || "";
  const frozen = !active(project.status);
  const canBrowse = mode === "propose" ? true : isPM && !frozen;
  const emptyBrowse = <T,>() => Promise.resolve({ data: [] as T[], error: null });

  const [
    { data: subrentData },
    assetBrowse,
    modelBrowse,
    caseBrowse,
    caseUnitBrowse,
    kitBrowse,
    kitItemBrowse,
    { data: pendingRequestData },
  ] = await Promise.all([
    canBrowse
      ? supabase
          .from("subrent_inventory")
          .select("*, models(name, make), suppliers(name)")
          .eq("status", "active")
          .is("deleted_at", null)
      : emptyBrowse<SubrentInventoryItem>(),
    canBrowse
      ? fetchAllRows<AssetHit>((from, to) =>
            supabase
              .from("assets")
              .select(
                "id, asset_tag, name, kind, model_id, quantity, status, models(name, make, category_id, weight_kg, dimensions, day_rate, replacement_cost)",
              )
              .order("name")
              .order("id")
              .range(from, to),
          )
      : emptyBrowse<AssetHit>(),
    canBrowse
      ? fetchAllRows<ModelHit>((from, to) =>
            supabase
              .from("models")
              .select("id, name, make, category_id, weight_kg, dimensions, day_rate, replacement_cost")
              .is("deleted_at", null)
              .eq("is_numbered", true)
              .order("name")
              .order("id")
              .range(from, to),
          )
      : emptyBrowse<ModelHit>(),
    canBrowse
      ? fetchAllRows<CaseHit>((from, to) =>
            supabase
              .from("unit_cases")
              .select("id, code, name")
              .is("deleted_at", null)
              .order("code")
              .order("id")
              .range(from, to),
          )
      : emptyBrowse<CaseHit>(),
    canBrowse
      ? fetchAllRows<CaseUnitHit>((from, to) =>
            supabase
              .from("numbered_units")
              .select("id, case_id, model_id, status, models(name, make, category_id)")
              .not("case_id", "is", null)
              .is("deleted_at", null)
              .order("id")
              .range(from, to),
          )
      : emptyBrowse<CaseUnitHit>(),
    canBrowse
      ? fetchAllRows<KitHit>((from, to) =>
            supabase
              .from("kits")
              .select("id, name, category_id, categories(name, parent_id)")
              .is("deleted_at", null)
              .order("name")
              .order("id")
              .range(from, to),
          )
      : emptyBrowse<KitHit>(),
    canBrowse
      ? fetchAllRows<KitItemHit>((from, to) =>
            supabase
              .from("kit_items")
              .select("kit_id, asset_id, assets(id, asset_tag, name, kind, status, deleted_at, models(name, make))")
              .order("kit_id")
              .order("asset_id")
              .range(from, to),
          )
      : emptyBrowse<KitItemHit>(),
    mode === "propose"
      ? supabase
          .from("project_gear_requests")
          .select(
            "asset_id, model_id, serialized_model_id, case_id, kit_id, subrent, supplier_id",
          )
          .eq("project_id", project.id)
          .eq("status", "pending")
      : Promise.resolve({ data: [] as unknown[], error: null }),
  ]);
  const subrentInventory =
    ((subrentData ?? []) as unknown as SubrentInventoryItem[]) ?? [];

  const pendingRequests = (pendingRequestData ?? []) as unknown as {
    asset_id: string | null;
    model_id: string | null;
    serialized_model_id: string | null;
    case_id: string | null;
    kit_id: string | null;
    subrent: boolean;
    supplier_id: string | null;
  }[];
  const requestedAssets = new Set(
    pendingRequests
      .map((row) => row.asset_id)
      .filter((id): id is string => Boolean(id)),
  );
  const requestedModels = new Set(
    pendingRequests
      .filter((row) => !row.subrent && row.model_id)
      .map((row) => row.model_id as string),
  );
  const requestedSerializedModels = new Set(
    pendingRequests
      .map((row) => row.serialized_model_id)
      .filter((id): id is string => Boolean(id)),
  );
  const requestedCases = new Set(
    pendingRequests
      .map((row) => row.case_id)
      .filter((id): id is string => Boolean(id)),
  );
  const requestedKits = new Set(
    pendingRequests
      .map((row) => row.kit_id)
      .filter((id): id is string => Boolean(id)),
  );
  const requestedSubrentKeys = new Set(
    pendingRequests
      .filter((row) => row.subrent && row.model_id)
      .map((row) => `${row.model_id}|${row.supplier_id ?? ""}`),
  );

  const caseModelSummary = summarizeCaseUnits(ownCaseUnits);

  // What the project already booked, grouped by model + supplier (a project
  // line has no link to the specific inventory row).
  const subrentKey = (modelId: string | null, supplierId: string | null) =>
    `${modelId ?? ""}|${supplierId ?? ""}`;
  const taken = new Map<string, number>();
  for (const line of lines) {
    if (!line.subrent) continue;
    const key = subrentKey(line.model_id, line.supplier_id);
    taken.set(key, (taken.get(key) ?? 0) + line.quantity);
  }
  const rented = new Map<string, number>();
  for (const item of subrentInventory) {
    const key = subrentKey(item.model_id, item.supplier_id);
    rented.set(key, (rented.get(key) ?? 0) + item.quantity);
  }
  const subrentChoices = subrentInventory.map((item) => ({
    ...item,
    remaining: Math.max(
      0,
      (rented.get(subrentKey(item.model_id, item.supplier_id)) ?? 0) -
        (taken.get(subrentKey(item.model_id, item.supplier_id)) ?? 0),
    ),
    requested: requestedSubrentKeys.has(
      subrentKey(item.model_id, item.supplier_id),
    ),
  }));

  // Flat "Parent · Child" names for the category filter.
  const catById = new Map(
    (categories ?? []).map((row) => [row.id, row]),
  );
  const catLabel = (id: string) => {
    const row = catById.get(id);
    if (!row) return "—";
    const parent = row.parent_id ? catById.get(row.parent_id) : null;
    return parent ? `${parent.name} · ${row.name}` : row.name;
  };

  const unitsByCase = new Map<string, CaseUnitHit[]>();
  for (const unit of caseUnitBrowse.data) {
    if (!unit.case_id) continue;
    const list = unitsByCase.get(unit.case_id) ?? [];
    list.push(unit);
    unitsByCase.set(unit.case_id, list);
  }

  const kitItemsByKit = new Map<string, KitItemHit[]>();
  const kitAssetIds = new Set<string>();
  for (const item of kitItemBrowse.data) {
    if (item.assets) kitAssetIds.add(item.asset_id);
    const list = kitItemsByKit.get(item.kit_id) ?? [];
    list.push(item);
    kitItemsByKit.set(item.kit_id, list);
  }

  const kitMatches = kitBrowse.data.filter((kit) => {
    if (cat && kit.category_id !== cat) return false;
    if (cleanQ) {
      const items = (kitItemsByKit.get(kit.id) ?? [])
        .map((item) => item.assets)
        .filter((asset): asset is NonNullable<typeof asset> => Boolean(asset));
      const haystack = [
        kit.name,
        kit.categories?.name,
        ...items.flatMap((asset) => [
          asset.asset_tag,
          asset.name,
          asset.models?.name,
          asset.models?.make,
        ]),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(cleanQ.toLowerCase())) return false;
    }
    return true;
  });

  const caseMatches = caseBrowse.data.filter((unitCase) => {
    const units = unitsByCase.get(unitCase.id) ?? [];
    if (
      cat &&
      !units.some((unit) => unit.models?.category_id === cat)
    ) {
      return false;
    }
    if (cleanQ) {
      const haystack = [
        unitCase.code,
        unitCase.name,
        ...units.flatMap((unit) => [unit.models?.name, unit.models?.make]),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(cleanQ.toLowerCase())) return false;
    }
    return true;
  });

  const assetMatches = assetBrowse.data.filter((hit) => {
    // Assets inside a kit are booked through their kit, not standalone.
    if (kitAssetIds.has(hit.id)) return false;
    if (cat && (hit.models as unknown as { category_id: string | null } | null)?.category_id !== cat)
      return false;
    if (
      cleanQ &&
      ![hit.asset_tag, hit.name, hit.models?.name, hit.models?.make]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(cleanQ.toLowerCase())
    )
      return false;
    return true;
  });

  const modelMatches = modelBrowse.data.filter((hit) => {
    if (cat && hit.category_id !== cat) return false;
    if (
      cleanQ &&
      ![hit.name, hit.make]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(cleanQ.toLowerCase())
    )
      return false;
    return true;
  });

  // What this project already holds (own lines only), so the browser can say
  // "in project", never offer a duplicate add, and leave its own count lines
  // out of what can still be added.
  const onProjectAssetIds = new Set<string>();
  const onProjectCaseIds = new Set<string>();
  const onProjectKitIds = new Set<string>();
  const onProjectNumberedModels = new Set<string>();
  const onProjectSerializedByModel = new Map<string, number>();
  const ownAssetQty = new Map<string, number>();
  const ownModelQty = new Map<string, number>();
  for (const line of lines) {
    if (line.subrent) continue;
    if (line.case_id) onProjectCaseIds.add(line.case_id);
    if (line.kit_id) onProjectKitIds.add(line.kit_id);
    if (line.asset_id) {
      onProjectAssetIds.add(line.asset_id);
      ownAssetQty.set(
        line.asset_id,
        (ownAssetQty.get(line.asset_id) ?? 0) + line.quantity,
      );
      if (line.assets?.kind === "serialized" && line.assets.model_id) {
        const modelId = line.assets.model_id;
        onProjectSerializedByModel.set(
          modelId,
          (onProjectSerializedByModel.get(modelId) ?? 0) + 1,
        );
      }
    } else if (line.model_id) {
      onProjectNumberedModels.add(line.model_id);
      ownModelQty.set(
        line.model_id,
        (ownModelQty.get(line.model_id) ?? 0) + line.quantity,
      );
    }
  }

  // Every other job's hold on the stock this browser reasons about, loaded
  // once: the project's own ids (they badge "in project" rows) plus the
  // browsed candidates (a kit with its whole family) where the Add gear
  // table shows.
  const holdWin = holdWindow(project);
  const assetIds = new Set(onProjectAssetIds);
  const modelIds = new Set([
    ...ownModelQty.keys(),
    ...caseModelSummary.map((row) => row.modelId),
  ]);
  const caseIds = new Set(onProjectCaseIds);
  for (const hit of assetMatches) assetIds.add(hit.id);
  for (const model of modelMatches) modelIds.add(model.id);
  for (const hit of caseMatches) caseIds.add(hit.id);
  for (const kit of kitMatches) {
    for (const item of kitItemsByKit.get(kit.id) ?? []) {
      if (item.assets) assetIds.add(item.assets.id);
    }
  }
  const ownCaseDemand = new Map(
    caseModelSummary.map((row) => [row.modelId, row.quantity]),
  );
  const unitCount = new Map<string, number>();
  const [claims] = await Promise.all([
    loadClaimsForWindow(
      holdWin,
      { assetIds: [...assetIds], modelIds: [...modelIds], caseIds: [...caseIds] },
      project.id,
    ),
    (async () => {
      for (const chunkIds of chunksOf([...modelIds], 100)) {
        const { data } = await fetchAllRows<{ model_id: string }>((from, to) =>
          supabase
            .from("numbered_units")
            .select("model_id")
            .in("model_id", chunkIds)
            .in("status", ["available", "checked_out"])
            .is("deleted_at", null)
            .order("id")
            .range(from, to),
        );
        for (const unit of data) {
          unitCount.set(unit.model_id, (unitCount.get(unit.model_id) ?? 0) + 1);
        }
      }
    })(),
  ]);
  // Project details for the hover cards on other-project claims in Add gear.
  const claimProjectIds = [
    ...new Set(
      [...claims.byAsset.values(), ...claims.byModel.values(), ...claims.byCase.values()]
        .flat()
        .map((claim) => claim.projectId),
    ),
  ];
  const claimProjects = await loadClaimProjects(supabase, claimProjectIds);
  const enrichClaims = (list: AvailabilityClaim[]): AvailabilityClaim[] =>
    list.map((claim) => ({
      ...claim,
      project: claimProjects.get(claim.projectId) ?? null,
    }));
  for (const [id, list] of claims.byAsset) {
    claims.byAsset.set(id, enrichClaims(list));
  }
  for (const [id, list] of claims.byModel) {
    claims.byModel.set(id, enrichClaims(list));
  }
  for (const [id, list] of claims.byCase) {
    claims.byCase.set(id, enrichClaims(list));
  }
  const assetClaims = (id: string) => claims.byAsset.get(id) ?? [];
  const modelClaims = (id: string) => claims.byModel.get(id) ?? [];
  const caseClaims = (id: string) => claims.byCase.get(id) ?? [];

  // Serialized units group by model in every view, so a PM adds 30 iDesks with
  // one count instead of ticking 30 rows; each unit stays its own line. Units
  // with no model stay individual so nothing is unaddable. Units already on
  // the project or held by another overlapping job are not free; a group with
  // nothing free stays listed, just disabled.
  const claimedIds = new Set<string>();
  for (const [id, list] of claims.byAsset) {
    if (list.length > 0) claimedIds.add(id);
  }
  const serializedMatches = assetMatches.filter((hit) => hit.kind === "serialized");
  const serializedIdsByModel = new Map<string, string[]>();
  for (const hit of serializedMatches) {
    if (!hit.model_id) continue;
    const ids = serializedIdsByModel.get(hit.model_id);
    if (ids) ids.push(hit.id);
    else serializedIdsByModel.set(hit.model_id, [hit.id]);
  }
  const serializedGroups = groupSerializedAssets(
    serializedMatches,
    new Set([...onProjectAssetIds, ...claimedIds]),
  ).flatMap((item) => (item.kind === "model" ? [item.row] : []));
  const freeSerializedByModel = new Map<string, AssetHit[]>();
  for (const hit of serializedMatches) {
    if (
      !hit.model_id ||
      hit.status !== "available" ||
      onProjectAssetIds.has(hit.id) ||
      claimedIds.has(hit.id)
    ) {
      continue;
    }
    const list = freeSerializedByModel.get(hit.model_id) ?? [];
    list.push(hit);
    freeSerializedByModel.set(hit.model_id, list);
  }
  for (const list of freeSerializedByModel.values()) {
    list.sort((a, b) => {
      const ta = a.asset_tag ?? "";
      const tb = b.asset_tag ?? "";
      return ta.localeCompare(tb) || a.id.localeCompare(b.id);
    });
  }
  const singleAssets = assetMatches.filter(
    (hit) => !(hit.kind === "serialized" && hit.model_id != null),
  );

  // The gear list paginates 10 lines and the browse rows 15, separately.
  const PAGE = 15;
  // Keep the gear list on its current page when only a browse pager moves.
  const linePage = Number.parseInt(lpage ?? "1", 10) || 1;

  // A single exclusive asset is blocked when another overlapping job holds it.
  const clashFor = (hit: AssetHit) => assetClaims(hit.id)[0] ?? null;

  const groupRow = (row: (typeof serializedGroups)[number]): GearAddRow => ({
    key: `sm:${row.modelId}`,
    serialized_model_id: row.modelId,
    label: row.label,
    sublabel: "serialized",
    make: row.make,
    weight_kg: row.weight_kg,
    dimensions: row.dimensions,
    day_rate: row.day_rate,
    replacement_cost: row.replacement_cost,
    free: row.available,
    fixedQty: false,
    maxQty: row.available,
    already: onProjectSerializedByModel.get(row.modelId) ?? 0,
    inProject: false,
    clash: null,
    claims: mergeClaims(
      ...(serializedIdsByModel.get(row.modelId) ?? []).map(assetClaims),
    ),
    requested: requestedSerializedModels.has(row.modelId),
    children: (freeSerializedByModel.get(row.modelId) ?? []).map((hit) => ({
      key: `a:${hit.id}`,
      asset_id: hit.id,
      label:
        [hit.asset_tag, hit.name ?? hit.models?.name]
          .filter(Boolean)
          .join(" · ") || "Serialized asset",
      requested:
        requestedSerializedModels.has(row.modelId) ||
        requestedAssets.has(hit.id),
    })),
  });

  const assetRow = (hit: AssetHit): GearAddRow => {
    const total =
      hit.kind === "bulk" && hit.status === "available"
        ? (hit.quantity ?? 0)
        : 0;
    const free =
      hit.kind === "bulk"
        ? addableFree(
            total,
            claimedQuantity(assetClaims(hit.id)),
            ownAssetQty.get(hit.id) ?? 0,
          )
        : null;
    return {
      key: `a:${hit.id}`,
      asset_id: hit.id,
      label:
        [hit.asset_tag, hit.name ?? hit.models?.name]
          .filter(Boolean)
          .join(" · ") || "Unnamed",
      sublabel: hit.kind === "bulk" ? "bulk stock" : null,
      make: hit.models?.make ?? null,
      weight_kg: hit.models?.weight_kg ?? null,
      dimensions: hit.models?.dimensions ?? null,
      day_rate: hit.models?.day_rate ?? null,
      replacement_cost: hit.models?.replacement_cost ?? null,
      free,
      fixedQty: hit.kind !== "bulk",
      maxQty: free ?? undefined,
      inProject: onProjectAssetIds.has(hit.id),
      requested: requestedAssets.has(hit.id),
      clash: hit.kind === "bulk" ? null : clashFor(hit),
      claims: hit.kind === "bulk" ? assetClaims(hit.id) : undefined,
    };
  };

  const modelRow = (model: ModelHit): GearAddRow => {
    const ownAllocated =
      (ownModelQty.get(model.id) ?? 0) +
      (ownCaseDemand.get(model.id) ?? 0);
    const free = addableFree(
      unitCount.get(model.id) ?? 0,
      claimedQuantity(modelClaims(model.id)),
      ownAllocated,
    );
    return {
      key: `m:${model.id}`,
      model_id: model.id,
      label: model.name,
      sublabel: null,
      make: model.make,
      weight_kg: model.weight_kg,
      dimensions: model.dimensions,
      day_rate: model.day_rate,
      replacement_cost: model.replacement_cost,
      free,
      fixedQty: false,
      maxQty: free,
      inProject: onProjectNumberedModels.has(model.id),
      requested: requestedModels.has(model.id),
      clash: null,
      claims: modelClaims(model.id),
    };
  };

  const caseRow = (unitCase: CaseHit): GearAddRow => {
    const units = unitsByCase.get(unitCase.id) ?? [];
    const summary = summarizeCaseUnits(units);
    const totalUnits = summary.reduce((sum, row) => sum + row.quantity, 0);
    return {
      key: `c:${unitCase.id}`,
      case_id: unitCase.id,
      label: `${unitCase.code} · ${unitCase.name}`,
      sublabel: `flight case · ${totalUnits} ${totalUnits === 1 ? "unit" : "units"}`,
      make: null,
      weight_kg: null,
      dimensions: null,
      day_rate: null,
      replacement_cost: null,
      free: null,
      emptyCase: totalUnits === 0,
      fixedQty: true,
      maxQty: 1,
      inProject: onProjectCaseIds.has(unitCase.id),
      requested: requestedCases.has(unitCase.id),
      clash: caseClaims(unitCase.id)[0] ?? null,
      claims: undefined,
    };
  };

  const kitRow = (kit: KitHit): GearAddRow => {
    const items = (kitItemsByKit.get(kit.id) ?? [])
      .map((item) => item.assets)
      .filter((asset): asset is NonNullable<typeof asset> => Boolean(asset));
    const labels = items.map(
      (asset) =>
        [asset.asset_tag, asset.name ?? asset.models?.name]
          .filter(Boolean)
          .join(" · ") || "Asset",
    );
    const claimsForKit = mergeClaims(
      ...items.map((asset) => assetClaims(asset.id)),
    );
    const allAvailable =
      items.length > 0 &&
      items.every(
        (asset) =>
          !asset.deleted_at &&
          asset.status === "available" &&
          !onProjectAssetIds.has(asset.id),
      );
    return {
      key: `k:${kit.id}`,
      kit_id: kit.id,
      label: kit.name,
      sublabel: `${catLabel(kit.category_id)} · ${items.length} ${
        items.length === 1 ? "asset" : "assets"
      }${labels.length > 0 ? ` · ${labels.slice(0, 3).join(", ")}${labels.length > 3 ? ` +${labels.length - 3}` : ""}` : ""}`,
      make: null,
      weight_kg: null,
      dimensions: null,
      day_rate: null,
      replacement_cost: null,
      free: allAvailable && claimsForKit.length === 0 ? 1 : 0,
      fixedQty: true,
      maxQty: 1,
      inProject: onProjectKitIds.has(kit.id),
      requested: requestedKits.has(kit.id),
      clash: claimsForKit[0] ?? null,
      claims: undefined,
    };
  };

  // Four Add gear buckets: serialized assets, kits, bulk stock and numbered
  // units (models + flight cases).
  const serializedAssetMatches = singleAssets.filter((hit) => hit.kind !== "bulk");
  const bulkAssetMatches = singleAssets.filter((hit) => hit.kind === "bulk");
  const serializedRows: GearAddRow[] = [
    ...serializedGroups.map(groupRow),
    ...serializedAssetMatches.map(assetRow),
  ];
  const kitRows: GearAddRow[] = kitMatches.map(kitRow);
  const bulkRows: GearAddRow[] = bulkAssetMatches.map(assetRow);
  const numberedRows: GearAddRow[] = [
    ...modelMatches.map(modelRow),
    ...caseMatches.map(caseRow),
  ];

  const paginate = (rows: GearAddRow[], raw: string | undefined) => {
    const pages = Math.max(1, Math.ceil(rows.length / PAGE));
    const requested = Number.parseInt(raw ?? "1", 10);
    const pageNumber = Math.min(
      Math.max(Number.isFinite(requested) ? requested : 1, 1),
      pages,
    );
    return {
      page: pageNumber,
      pages,
      rows: rows.slice((pageNumber - 1) * PAGE, pageNumber * PAGE),
    };
  };
  const serializedPager = paginate(serializedRows, page);
  const kitPager = paginate(kitRows, kpage);
  const bulkPager = paginate(bulkRows, bpage);
  const numberedPager = paginate(numberedRows, npage);

  const pageHrefFor = (next: {
    page?: number;
    lpage?: number;
    kpage?: number;
    bpage?: number;
    npage?: number;
  }) => {
    const params = new URLSearchParams();
    if (cat) params.set("cat", cat);
    if (lineq) params.set("lineq", lineq);
    const p = next.page ?? serializedPager.page;
    const kp = next.kpage ?? kitPager.page;
    const bp = next.bpage ?? bulkPager.page;
    const np = next.npage ?? numberedPager.page;
    const lp = next.lpage ?? linePage;
    if (p > 1) params.set("page", String(p));
    if (kp > 1) params.set("kpage", String(kp));
    if (bp > 1) params.set("bpage", String(bp));
    if (np > 1) params.set("npage", String(np));
    if (lp > 1) params.set("lpage", String(lp));
    if (mode === "propose") {
      params.set("tab", "propose");
      return `/tech/projects/${project.id}${params.size ? `?${params}` : ""}#propose-gear`;
    }
    return areaHref(
      `/pm/projects/${project.id}${params.size ? `?${params}` : ""}`,
      area,
    );
  };
  const serializedHref = (n: number) => pageHrefFor({ page: n });
  const kitHref = (n: number) => pageHrefFor({ kpage: n });
  const bulkHref = (n: number) => pageHrefFor({ bpage: n });
  const numberedHref = (n: number) => pageHrefFor({ npage: n });

  return (
    <>
      <div className="mt-4 space-y-3">
        {serializedRows.length + kitRows.length + bulkRows.length + numberedRows.length === 0 ? (
          <EmptyState
            title={
              cat || cleanQ
                ? "Nothing matches those filters"
                : mode === "propose"
                  ? "Browse or filter to request gear"
                  : "Browse or filter to add gear"
            }
          />
        ) : (
          <>
            <GearAddSection
              title="Serialized"
              hint="Kits and individually tagged items."
              count={serializedRows.length}
              collapsible={false}
              defaultOpen
            >
              {serializedPager.rows.length === 0 ? (
                <p className="muted text-sm">
                  No serialized items match those filters.
                </p>
              ) : (
                <>
                  <GearAddTable
                    projectId={project.id}
                    rows={serializedPager.rows}
                    area={area}
                    storeKey="serialized"
                    mode={mode}
                    claimHrefBase={mode === "propose" ? "/tech/projects" : "/pm/projects"}
                  />
                  <Pagination
                    page={serializedPager.page}
                    pages={serializedPager.pages}
                    href={serializedHref}
                    scroll={false}
                    className="mt-4 flex items-center justify-between gap-3"
                  />
                </>
              )}
            </GearAddSection>

            <GearAddSection
              title="Kits"
              hint="Reusable bundles of serialized assets; adding a kit adds every asset inside it."
              count={kitRows.length}
              collapsible={false}
              defaultOpen
            >
              {kitPager.rows.length === 0 ? (
                <p className="muted text-sm">
                  No kits match those filters.
                </p>
              ) : (
                <>
                  <GearAddTable
                    projectId={project.id}
                    rows={kitPager.rows}
                    area={area}
                    storeKey="kits"
                    mode={mode}
                    claimHrefBase={mode === "propose" ? "/tech/projects" : "/pm/projects"}
                  />
                  <Pagination
                    page={kitPager.page}
                    pages={kitPager.pages}
                    href={kitHref}
                    scroll={false}
                    className="mt-4 flex items-center justify-between gap-3"
                  />
                </>
              )}
            </GearAddSection>

            <GearAddSection
              title="Bulk stock"
              hint="Stock counted by quantity."
              count={bulkRows.length}
              collapsible={bulkRows.length > 0}
              defaultOpen={false}
            >
              {bulkPager.rows.length === 0 ? (
                <p className="muted text-sm">
                  No bulk stock matches those filters.
                </p>
              ) : (
                <>
                  <GearAddTable
                    projectId={project.id}
                    rows={bulkPager.rows}
                    area={area}
                    storeKey="bulk"
                    mode={mode}
                    claimHrefBase={mode === "propose" ? "/tech/projects" : "/pm/projects"}
                  />
                  <Pagination
                    page={bulkPager.page}
                    pages={bulkPager.pages}
                    href={bulkHref}
                    scroll={false}
                    className="mt-4 flex items-center justify-between gap-3"
                  />
                </>
              )}
            </GearAddSection>

            <GearAddSection
              title="Numbered units"
              hint="Numbered-unit models and flight cases."
              count={numberedRows.length}
              collapsible={numberedRows.length > 0}
              defaultOpen={false}
            >
              {numberedPager.rows.length === 0 ? (
                <p className="muted text-sm">
                  No numbered units match those filters.
                </p>
              ) : (
                <>
                  <GearAddTable
                    projectId={project.id}
                    rows={numberedPager.rows}
                    area={area}
                    storeKey="numbered"
                    mode={mode}
                    claimHrefBase={mode === "propose" ? "/tech/projects" : "/pm/projects"}
                  />
                  <Pagination
                    page={numberedPager.page}
                    pages={numberedPager.pages}
                    href={numberedHref}
                    scroll={false}
                    className="mt-4 flex items-center justify-between gap-3"
                  />
                </>
              )}
            </GearAddSection>
          </>
        )}
      </div>

      {subrentInventory.length > 0 && (
        <section className={mode === "propose" ? "mt-6 rounded-[var(--radius-popover)] bg-soft/50 p-4 sm:p-5" : "card mt-6"}>
          <h2 className="card-title mb-1">
            {mode === "propose"
              ? "Propose sub-rented gear"
              : "Add sub-rented gear"}
          </h2>
          <p className="muted mb-3 text-[13px]">
            {mode === "propose"
              ? "Request overflow gear rented in from suppliers. A project manager approves the request before it is added."
              : "Add overflow gear rented in from suppliers. You can add up to the quantity that was rented in; no more."}
          </p>
          <SubrentAddForm
            projectId={project.id}
            items={subrentChoices}
            mode={mode}
          />
        </section>
      )}
    </>
  );
}
