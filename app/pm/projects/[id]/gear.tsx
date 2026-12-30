import EmptyState from "@/components/empty-state";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import LineEditor from "@/components/line-editor";
import SubrentAddForm from "@/components/subrent-add-form";
import GearFilters from "@/components/gear-filters";
import GearAddTable, { type GearAddRow } from "@/components/gear-add-table";
import GearAddSection from "@/components/gear-add-section";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import GearRemoveButton from "@/components/gear-remove-button";
import Pagination from "@/components/pagination";
import GearLineGroup from "@/components/gear-line-group";
import NumberedModelGroup from "@/components/numbered-model-group";
import KitProjectGroup from "@/components/kit-project-group";
import GearBulkRemove from "@/components/gear-bulk-remove";
import GearSelectAll from "@/components/gear-select-all";
import { groupSerializedAssets, groupGearLines } from "@/lib/serialized-grouping";
import { holdWindow } from "@/lib/schedule";
import {
  addableFree,
  claimedQuantity,
  mergeClaims,
  projectFree,
  type AvailabilityClaim,
} from "@/lib/availability";
import { loadClaimProjects } from "@/lib/queries/claim-projects";
import { loadClaimsForWindow } from "@/lib/queries/project-availability";
import { loadCaseUnits } from "@/lib/queries/project-cases";
import { summarizeCaseUnits } from "@/lib/project-cases";
import type { ProjectStatus } from "@/lib/types";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

type LineRow = {
  id: string;
  quantity: number;
  subrent: boolean;
  notes: string | null;
  asset_id: string | null;
  model_id: string | null;
  case_id: string | null;
  kit_id: string | null;
  supplier_id: string | null;
  suppliers: { name: string | null } | null;
  assets: {
    asset_tag: string | null;
    name: string | null;
    kind: string;
    model_id: string | null;
    quantity: number | null;
    status: string;
    models: { name: string | null; make: string | null } | null;
  } | null;
  models: { name: string | null; make: string | null } | null;
  unit_cases: { id: string; code: string; name: string } | null;
  kits: { id: string; code: string | null; name: string } | null;
};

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

type CheckoutRow = {
  asset_id: string | null;
  unit_id: string | null;
  model_id: string | null;
  quantity: number | null;
  quantity_in: number | null;
  checked_in_at: string | null;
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

const active = (status: ProjectStatus) =>
  status !== "completed" && status !== "cancelled";

function chunksOf<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export default async function GearSection({
  project,
  isPM,
  cat,
  lineq,
  page,
  kpage,
  bpage,
  npage,
  lpage,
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
  isPM: boolean;
  cat?: string;
  lineq?: string;
  page?: string;
  kpage?: string;
  bpage?: string;
  npage?: string;
  lpage?: string;
}) {
  const supabase = await createServerClient();
  const area = await areaBase();
  const cleanQ = lineq?.trim().replace(/[,%()]/g, " ") || "";
  const frozen = !active(project.status);
  const canBrowse = isPM && !frozen;
  const emptyBrowse = <T,>() => Promise.resolve({ data: [] as T[], error: null });

  const [
    { data: items },
    { data: checkoutData },
    { data: categories },
    { data: subrentData },
    assetBrowse,
    modelBrowse,
    caseBrowse,
    caseUnitBrowse,
    kitBrowse,
    kitItemBrowse,
  ] = await Promise.all([
    supabase
      .from("project_items")
      .select(
        "id, quantity, subrent, notes, asset_id, model_id, case_id, kit_id, supplier_id, suppliers(name), assets(asset_tag, name, kind, model_id, quantity, status, models(name, make)), models(name, make), unit_cases(id, code, name), kits(id, code, name)",
      )
      .eq("project_id", project.id)
      .order("created_at", { ascending: false }),
    fetchAllRows<CheckoutRow>((from, to) =>
      supabase
        .from("checkouts")
        .select("asset_id, unit_id, model_id, quantity, quantity_in, checked_in_at")
        .eq("project_id", project.id)
        .order("checked_out_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    supabase
      .from("categories")
      .select("id, name, parent_id")
      .is("deleted_at", null)
      .order("name"),
    supabase
      .from("subrent_inventory")
      .select("*, models(name, make), suppliers(name)")
      .eq("status", "active")
      .is("deleted_at", null),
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
  ]);
  const lines = (items ?? []) as unknown as LineRow[];
  const checkouts = checkoutData;
  const subrentInventory =
    ((subrentData ?? []) as unknown as SubrentInventoryItem[]) ?? [];

  // Units inside the flight cases booked on this project: the project totals
  // are derived live from these, never copied out of inventory.
  const ownCaseIds = [
    ...new Set(
      lines
        .map((line) => line.case_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const ownCaseUnits = ownCaseIds.length
    ? await loadCaseUnits(supabase, ownCaseIds)
    : [];
  const caseModelSummary = summarizeCaseUnits(ownCaseUnits);
  const caseHasModelUnits = new Set(
    ownCaseUnits
      .filter((unit) => unit.case_id && unit.model_id)
      .map((unit) => unit.case_id as string),
  );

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

  const scanBadge = (line: LineRow): string | null => {
    if (line.assets && line.assets.kind !== "bulk") {
      const rows = checkouts.filter((c) => c.asset_id === line.asset_id);
      const row = rows.find((c) => !c.checked_in_at) ?? rows[0];
      return row ? (row.checked_in_at ? "returned" : "out") : null;
    }
    const rows = checkouts.filter(
      (c) =>
        (c.model_id && c.model_id === line.model_id) ||
        (c.asset_id && c.asset_id === line.asset_id && c.quantity),
    );
    const row = rows.find((c) => !c.checked_in_at) ?? rows[0];
    if (!row) return null;
    return row.checked_in_at
      ? `${row.quantity_in ?? row.quantity} back`
      : `${row.quantity} out`;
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

  // Every other job's hold on the stock this page reasons about, loaded once:
  // the project's own lines for the gear-list badges, plus the browsed
  // candidates (a kit with its whole family) where the Add gear table shows.
  const holdWin = holdWindow(project);
  const assetIds = new Set(onProjectAssetIds);
  const modelIds = new Set([
    ...ownModelQty.keys(),
    ...caseModelSummary.map((row) => row.modelId),
  ]);
  const caseIds = new Set(onProjectCaseIds);
  if (canBrowse) {
    for (const hit of assetMatches) assetIds.add(hit.id);
    for (const model of modelMatches) modelIds.add(model.id);
    for (const hit of caseMatches) caseIds.add(hit.id);
    for (const kit of kitMatches) {
      for (const item of kitItemsByKit.get(kit.id) ?? []) {
        if (item.assets) assetIds.add(item.assets.id);
      }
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

  // How much stock each count line can still draw on, for the "not enough"
  // badge: the project's own lines are part of the total here.
  const lineFree = new Map<string, number>();
  for (const line of lines) {
    if (line.subrent) continue;
    if (line.assets?.kind === "bulk" && line.asset_id) {
      lineFree.set(
        line.id,
        projectFree(
          line.assets.status === "available"
            ? (line.assets.quantity ?? 0)
            : 0,
          claimedQuantity(assetClaims(line.asset_id)),
        ),
      );
    } else if (line.model_id) {
      lineFree.set(
        line.id,
        projectFree(
          unitCount.get(line.model_id) ?? 0,
          claimedQuantity(modelClaims(line.model_id)),
        ),
      );
    }
  }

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
  const LINE_PAGE = 10;

  // Serialized lines collapse into groups, and numbered-unit lines fold by
  // model across their booked flight cases, so paginate display items (a
  // group is one row) rather than the raw lines. "returned" means checked in
  // and not currently out again, matching the per-line badge.
  const lineOrder = new Map(lines.map((line, index) => [line.id, index]));
  const openAssetIds = new Set(
    checkouts
      .filter((c) => c.asset_id && !c.checked_in_at)
      .map((c) => c.asset_id as string),
  );
  const returnedAssetIds = new Set(
    checkouts
      .filter(
        (c) => c.asset_id && c.checked_in_at && !openAssetIds.has(c.asset_id),
      )
      .map((c) => c.asset_id as string),
  );
  const openUnitIds = new Set(
    checkouts
      .filter((c) => c.unit_id && !c.checked_in_at)
      .map((c) => c.unit_id as string),
  );
  const returnedUnitIds = new Set(
    checkouts
      .filter(
        (c) => c.unit_id && c.checked_in_at && !openUnitIds.has(c.unit_id),
      )
      .map((c) => c.unit_id as string),
  );

  const caseLineByCaseId = new Map<string, LineRow>();
  for (const line of lines) {
    if (line.case_id) caseLineByCaseId.set(line.case_id, line);
  }
  const looseLinesByModel = new Map<string, LineRow[]>();
  for (const line of lines) {
    if (!line.model_id || line.subrent) continue;
    const list = looseLinesByModel.get(line.model_id) ?? [];
    list.push(line);
    looseLinesByModel.set(line.model_id, list);
  }
  const caseOutBack = (caseId: string, modelId: string) => {
    let out = 0;
    let back = 0;
    for (const unit of ownCaseUnits) {
      if (unit.case_id !== caseId || unit.model_id !== modelId) continue;
      if (openUnitIds.has(unit.id)) out += 1;
      else if (returnedUnitIds.has(unit.id)) back += 1;
    }
    return { out, back };
  };
  const looseOutBack = (modelId: string) => {
    let out = 0;
    let back = 0;
    for (const row of checkouts) {
      if (row.model_id !== modelId || row.quantity == null) continue;
      if (!row.checked_in_at) out += row.quantity;
      else back += row.quantity_in ?? row.quantity;
    }
    return { out, back };
  };

  type NumberedGroupDisplay = {
    kind: "numbered";
    modelId: string;
    label: string;
    make: string | null;
    total: number;
    free: number;
    short: number;
    cases: {
      lineId: string;
      caseId: string;
      code: string;
      name: string;
      quantity: number;
      out: number;
      back: number;
      order: number;
    }[];
    looseLines: {
      id: string;
      quantity: number;
      notes: string | null;
      out: number;
      back: number;
    }[];
    out: number;
    back: number;
    order: number;
  };

  const numberedModelIds = [
    ...new Set([
      ...caseModelSummary.map((row) => row.modelId),
      ...looseLinesByModel.keys(),
    ]),
  ];
  const numberedGroups: NumberedGroupDisplay[] = numberedModelIds.map((modelId) => {
    const caseRow = caseModelSummary.find((row) => row.modelId === modelId);
    const looseLines = looseLinesByModel.get(modelId) ?? [];
    const label =
      caseRow?.label ?? looseLines[0]?.models?.name ?? "Unnamed model";
    const make = caseRow?.make ?? looseLines[0]?.models?.make ?? null;
    const cases = Object.entries(caseRow?.byCase ?? {})
      .map(([caseId, quantity]) => {
        const line = caseLineByCaseId.get(caseId);
        if (!line) return null;
        const ob = caseOutBack(caseId, modelId);
        return {
          lineId: line.id,
          caseId,
          code: line.unit_cases?.code ?? "Case",
          name: line.unit_cases?.name ?? "",
          quantity,
          out: ob.out,
          back: ob.back,
          order: lineOrder.get(line.id) ?? lines.length,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
      .sort((a, b) => a.order - b.order);
    const loose = looseOutBack(modelId);
    const looseEntries = looseLines.map((line) => ({
      id: line.id,
      quantity: line.quantity,
      notes: line.notes,
      out: loose.out,
      back: loose.back,
    }));
    const total =
      (caseRow?.quantity ?? 0) +
      looseLines.reduce((sum, line) => sum + line.quantity, 0);
    const free = projectFree(
      unitCount.get(modelId) ?? 0,
      claimedQuantity(modelClaims(modelId)),
    );
    const orderValues = [
      ...cases.map((entry) => entry.order),
      ...looseLines.map((line) => lineOrder.get(line.id) ?? lines.length),
    ];
    return {
      kind: "numbered" as const,
      modelId,
      label,
      make,
      total,
      free,
      short: Math.max(0, total - free),
      cases,
      looseLines: looseEntries,
      out:
        cases.reduce((sum, entry) => sum + entry.out, 0) +
        (looseLines.length > 0 ? loose.out : 0),
      back:
        cases.reduce((sum, entry) => sum + entry.back, 0) +
        (looseLines.length > 0 ? loose.back : 0),
      order: orderValues.length ? Math.min(...orderValues) : lines.length,
    };
  });

  const kitLinesById = new Map<string, LineRow[]>();
  for (const line of lines) {
    if (!line.kit_id) continue;
    const list = kitLinesById.get(line.kit_id) ?? [];
    list.push(line);
    kitLinesById.set(line.kit_id, list);
  }
  const kitGroups = [...kitLinesById.entries()].map(([kitId, kitLines]) => ({
    kind: "kit" as const,
    kitId,
    kitName: kitLines[0]?.kits?.name ?? "Kit",
    kitCode: kitLines[0]?.kits?.code ?? null,
    lines: kitLines,
    out: kitLines.filter(
      (line) => line.asset_id != null && openAssetIds.has(line.asset_id),
    ).length,
    back: kitLines.filter(
      (line) => line.asset_id != null && returnedAssetIds.has(line.asset_id),
    ).length,
    order: Math.min(
      ...kitLines.map((line) => lineOrder.get(line.id) ?? lines.length),
    ),
  }));

  const baseLines = lines.filter((line) => {
    if (line.kit_id) return false;
    if (line.model_id && !line.subrent) return false;
    if (line.case_id && caseHasModelUnits.has(line.case_id)) return false;
    return true;
  });
  const baseDisplayItems = groupGearLines(
    baseLines,
    openAssetIds,
    returnedAssetIds,
  );
  const combinedDisplay = [
    ...baseDisplayItems.map((item) => ({
      kind: "base" as const,
      item,
      order:
        item.kind === "group"
          ? Math.min(
              ...item.group.lines.map(
                (line) => lineOrder.get(line.id) ?? lines.length,
              ),
            )
          : (lineOrder.get(item.line.id) ?? lines.length),
    })),
    ...numberedGroups.map((group) => ({
      kind: "numbered" as const,
      group,
      order: group.order,
    })),
    ...kitGroups,
  ].sort((a, b) => a.order - b.order);

  const linePages = Math.max(1, Math.ceil(combinedDisplay.length / LINE_PAGE));
  const lineRequested = Number.parseInt(lpage ?? "1", 10);
  const linePageNumber = Math.min(
    Math.max(Number.isFinite(lineRequested) ? lineRequested : 1, 1),
    linePages,
  );
  const visibleDisplayItems = combinedDisplay.slice(
    (linePageNumber - 1) * LINE_PAGE,
    linePageNumber * LINE_PAGE,
  );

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
    children: (freeSerializedByModel.get(row.modelId) ?? []).map((hit) => ({
      key: `a:${hit.id}`,
      asset_id: hit.id,
      label:
        [hit.asset_tag, hit.name ?? hit.models?.name]
          .filter(Boolean)
          .join(" · ") || "Serialized asset",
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
    const lp = next.lpage ?? linePageNumber;
    if (p > 1) params.set("page", String(p));
    if (kp > 1) params.set("kpage", String(kp));
    if (bp > 1) params.set("bpage", String(bp));
    if (np > 1) params.set("npage", String(np));
    if (lp > 1) params.set("lpage", String(lp));
    return areaHref(
      `/pm/projects/${project.id}${params.size ? `?${params}` : ""}`,
      area,
    );
  };
  const serializedHref = (n: number) => pageHrefFor({ page: n });
  const kitHref = (n: number) => pageHrefFor({ kpage: n });
  const bulkHref = (n: number) => pageHrefFor({ bpage: n });
  const numberedHref = (n: number) => pageHrefFor({ npage: n });
  // Jump back to the top of the gear list so page 2 opens where the list is,
  // not down at the Add gear card.
  const lineHref = (n: number) => `${pageHrefFor({ lpage: n })}#gear-list`;

  return (
    <>
      <section id="gear-list" className="card scroll-mt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="card-title">
            Gear
            <Badge variant="secondary" className="badge ml-2 bg-page text-muted">{lines.length}</Badge>
          </h2>
          {isPM && !frozen && lines.length > 0 && (
            <GearBulkRemove key={lines.length} projectId={project.id} />
          )}
        </div>

        {lines.length === 0 ? (
          <EmptyState
            title="Nothing on the gear list yet"
            hint="Add gear from the catalog below."
          />
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full min-w-[720px] text-sm">
              <TableHeader className="border-b border-line">
                <TableRow>
                  <TableHead className="th w-10">
                    <GearSelectAll key={lines.length} />
                  </TableHead>
                  <TableHead className="th">Gear</TableHead>
                  <TableHead className="th">Make</TableHead>
                  <TableHead className="th">Qty</TableHead>
                  <TableHead className="th">Status</TableHead>
                  <TableHead className="th">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="row-divide">
                {visibleDisplayItems.map((entry) => {
                  if (entry.kind === "kit") {
                    return (
                      <KitProjectGroup
                        key={`kg:${entry.kitId}`}
                        projectId={project.id}
                        kitId={entry.kitId}
                        kitName={entry.kitName}
                        kitCode={entry.kitCode}
                        isPM={isPM}
                        frozen={frozen}
                        lines={entry.lines.map((line) => ({
                          id: line.id,
                          label:
                            [
                              line.assets?.asset_tag,
                              line.assets?.name ?? line.assets?.models?.name,
                            ]
                              .filter(Boolean)
                              .join(" · ") || "Asset",
                          scan: scanBadge(line),
                        }))}
                        out={entry.out}
                        back={entry.back}
                      />
                    );
                  }
                  if (entry.kind === "numbered") {
                    const group = entry.group;
                    return (
                      <NumberedModelGroup
                        key={`nm:${group.modelId}`}
                        projectId={project.id}
                        isPM={isPM}
                        frozen={frozen}
                        label={group.label}
                        make={group.make}
                        total={group.total}
                        free={group.free}
                        short={group.short}
                        cases={group.cases}
                        looseLines={group.looseLines}
                        out={group.out}
                        back={group.back}
                      />
                    );
                  }
                  const item = entry.item;
                  if (item.kind === "group") {
                    return (
                      <GearLineGroup
                        key={item.group.modelId}
                        projectId={project.id}
                        isPM={isPM}
                        frozen={frozen}
                        label={item.group.label}
                        make={item.group.make}
                        lines={item.group.lines.map((l) => ({
                          id: l.id,
                          label:
                            [
                              l.assets?.asset_tag,
                              l.assets?.name ?? l.assets?.models?.name,
                            ]
                              .filter(Boolean)
                              .join(" · ") || "Unnamed",
                          make: l.assets?.models?.make ?? null,
                          scan: scanBadge(l),
                        }))}
                        out={item.group.out}
                        back={item.group.back}
                      />
                    );
                  }
                  const line = item.line;
                  const label = line.assets
                    ? [
                        line.assets.asset_tag,
                        line.assets.name ?? line.assets.models?.name,
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : line.case_id
                      ? [line.unit_cases?.code, line.unit_cases?.name]
                          .filter(Boolean)
                          .join(" · ") || "Flight case"
                      : [line.models?.make, line.models?.name]
                          .filter(Boolean)
                          .join(" ");
                  const make =
                    line.assets?.models?.make ?? line.models?.make ?? null;
                  const isCount =
                    (line.assets?.kind === "bulk" ||
                      Boolean(line.model_id)) &&
                    !line.subrent;
                  const free = lineFree.get(line.id) ?? 0;
                  const short = isCount ? Math.max(0, line.quantity - free) : 0;
                  const scan = scanBadge(line);
                  const hasStatus =
                    scan ||
                    line.subrent ||
                    isCount;
                  return (
                    <TableRow
                      key={line.id}
                      className="align-middle transition-colors hover:bg-row-hover"
                    >
                      <TableCell className="td w-10">
                        <input
                          type="checkbox"
                          name="line_ids"
                          value={JSON.stringify([line.id])}
                          form="gear-bulk-remove-form"
                          aria-label={`Select ${label}`}
                          className="h-4 w-4 accent-brand"
                        />
                      </TableCell>
                      <TableCell className="td font-medium text-ink">
                        {label}
                        {line.notes && (
                          <span className="mt-0.5 block text-xs font-normal text-muted">
                            {line.notes}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="td text-muted">{make ?? "—"}</TableCell>
                      <TableCell className="td">
                        <Badge variant="secondary" className="badge bg-page font-mono text-muted">
                          ×{line.quantity}
                        </Badge>
                      </TableCell>
                      <TableCell className="td">
                        {hasStatus ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {isCount && (
                              <Badge variant="secondary"
                                className={`badge gap-1.5 ${
                                  short > 0
                                    ? "bg-warning-soft text-warning"
                                    : "bg-positive-soft text-positive"
                                }`}
                              >
                                {short > 0
                                  ? `short ${short} — sub-rent the rest`
                                  : `${free} free`}
                              </Badge>
                            )}
                            {scan && (
                              <Badge variant="secondary"
                                className={`badge gap-1.5 ${
                                  scan === "out" || scan.endsWith(" out")
                                    ? "bg-info-soft text-info"
                                    : "bg-positive-soft text-positive"
                                }`}
                              >
                                {scan}
                              </Badge>
                            )}
                            {line.subrent && (
                              <Badge variant="secondary" className="badge bg-warning-soft text-warning">
                                sub-rented
                              </Badge>
                            )}
                            {line.subrent && line.suppliers?.name && (
                              <Badge variant="secondary" className="badge bg-page text-muted">
                                from {line.suppliers.name}
                              </Badge>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted">None</span>
                        )}
                      </TableCell>
                      <TableCell className="td">
                        <div className="flex items-center justify-end gap-1">
                          {/* Only count lines are editable: kits and individual
                              items are one line each, forever. */}
                          {(line.assets?.kind === "bulk" ||
                            Boolean(line.model_id)) &&
                            isPM &&
                            !frozen && (
                              <LineEditor
                                line={{
                                  id: line.id,
                                  project_id: project.id,
                                  label: label.split(" · ")[0] ?? label,
                                  quantity: line.quantity,
                                  notes: line.notes,
                                  subrent: line.subrent,
                                }}
                              />
                            )}
                          {isPM && !frozen && (
                            <GearRemoveButton
                              lineId={line.id}
                              projectId={project.id}
                              label={label}
                            />
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        <Pagination
          page={linePageNumber}
          pages={linePages}
          href={lineHref}
          className="mt-4 flex items-center justify-between gap-3"
        />
      </section>

      {isPM && !frozen && (
        <section className="card">
          <h2 className="card-title mb-3">Add gear</h2>

          {holdWin.start == null && (
            <p className="mb-3 rounded-lg border border-warning/15 bg-warning-soft px-3 py-2 text-xs text-warning">
              This project has no dates yet, so it holds its gear on every
              date. Add a load-in and load-out in Details to narrow it.
            </p>
          )}

          <GearFilters
            projectId={project.id}
            categories={(categories ?? []).map((category) => ({
              id: category.id,
              label: catLabel(category.id),
            }))}
            cat={cat}
            lineq={lineq}
          />

          <div className="mt-4 space-y-3">
            {serializedRows.length + kitRows.length + bulkRows.length + numberedRows.length === 0 ? (
              <EmptyState
                title={
                  cat || cleanQ
                    ? "Nothing matches those filters"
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
        </section>
      )}

      {isPM && !frozen && subrentInventory.length > 0 && (
        <section className="card">
          <h2 className="card-title mb-1">Add sub-rented gear</h2>
          <p className="muted mb-3 text-[13px]">
            Add overflow gear rented in from suppliers. You can add up to
            the quantity that was rented in; no more.
          </p>
          <SubrentAddForm projectId={project.id} items={subrentChoices} />
        </section>
      )}
    </>
  );
}
