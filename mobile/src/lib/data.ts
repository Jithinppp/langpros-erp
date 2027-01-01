import { isPmLike, isTech } from "./roles";
import { companyDay, formatDate } from "./format";
import {
  buildEquipmentRows,
  buildProjectDetails,
  type ExportLine,
  type ExportProject,
  type ProjectExportData,
} from "./project-export";
import {
  isLowStock,
  matchesExact,
  subtreeIds,
  type AssetFilters,
} from "./asset-filters";
import { supabase } from "./supabase";

export type ProjectSummary = {
  id: string;
  job_id: string;
  status: string;
  event_name: string | null;
  event_start_date: string | null;
  event_end_date: string | null;
  load_in_date: string | null;
  load_out_date: string | null;
  venue: string | null;
  hall_name: string | null;
  address: string | null;
  city: string | null;
  clients: { name: string | null } | null;
  project_types: { code: string | null; name: string | null } | null;
  venues: { name: string | null; gmap_url?: string | null } | null;
};

const PROJECT_FIELDS =
  "id, job_id, status, event_name, event_start_date, event_end_date, load_in_date, load_out_date, venue, hall_name, address, city, clients(name), project_types(code, name), venues(name, gmap_url)";

export async function fetchProjects(): Promise<ProjectSummary[]> {
  const { data, error } = await supabase
    .from("projects")
    .select(PROJECT_FIELDS)
    .is("deleted_at", null)
    .order("load_in_date", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as ProjectSummary[];
}

export async function fetchAssignedProjectIds(userId: string): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("project_assignments")
    .select("project_id")
    .eq("user_id", userId);
  if (error) return new Set();
  return new Set((data ?? []).map((row) => row.project_id as string));
}

export async function fetchAssignedProjects(userId: string): Promise<ProjectSummary[]> {
  const ids = [...(await fetchAssignedProjectIds(userId))];
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("projects")
    .select(PROJECT_FIELDS)
    .is("deleted_at", null)
    .in("id", ids)
    .order("load_in_date", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as ProjectSummary[];
}

export type ProjectDetail = ProjectSummary & {
  notes: string | null;
  gmap_url: string | null;
  created_by: string | null;
  pm_name: string | null;
  crew_names: string[];
};

export async function fetchProject(id: string): Promise<ProjectDetail | null> {
  const { data, error } = await supabase
    .from("projects")
    .select(`${PROJECT_FIELDS}, notes, gmap_url, created_by`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const project = data as unknown as Omit<
    ProjectDetail,
    "pm_name" | "crew_names"
  >;

  const { data: assignmentRows } = await supabase
    .from("project_assignments")
    .select("user_id")
    .eq("project_id", id);
  const crewIds = ((assignmentRows ?? []) as { user_id: string }[]).map(
    (row) => row.user_id,
  );
  const profileIds = [
    ...new Set([
      ...crewIds,
      ...(project.created_by ? [project.created_by] : []),
    ]),
  ];
  const names = new Map<string, string | null>();
  if (profileIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", profileIds);
    for (const row of (profiles ?? []) as {
      id: string;
      full_name: string | null;
    }[]) {
      names.set(row.id, row.full_name);
    }
  }
  const crewNames = crewIds
    .map((crewId) => names.get(crewId) ?? "")
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
  return {
    ...project,
    pm_name: project.created_by
      ? (names.get(project.created_by) ?? null)
      : null,
    crew_names: crewNames,
  };
}

type ExportRawLine = ExportLine & {
  case_id: string | null;
  unit_cases: { code: string | null; name: string | null } | null;
};

type ExportCaseUnit = {
  id: string;
  case_id: string | null;
  model_id: string | null;
  status: string;
  models: { name: string | null; make: string | null } | null;
};

function summarizeCaseUnitsForExport(units: ExportCaseUnit[]) {
  const byModel = new Map<
    string,
    { modelId: string; label: string; make: string | null; quantity: number }
  >();
  for (const unit of units) {
    if (!unit.model_id) continue;
    let row = byModel.get(unit.model_id);
    if (!row) {
      row = {
        modelId: unit.model_id,
        label: unit.models?.name ?? "Unnamed model",
        make: unit.models?.make ?? null,
        quantity: 0,
      };
      byModel.set(unit.model_id, row);
    }
    row.quantity += 1;
  }
  return [...byModel.values()].sort(
    (a, b) => a.label.localeCompare(b.label) || a.modelId.localeCompare(b.modelId),
  );
}

export async function fetchProjectExport(
  id: string,
): Promise<ProjectExportData | null> {
  const { data: raw, error: projectError } = await supabase
    .from("projects")
    .select(
      "id, job_id, status, event_name, event_start_date, event_end_date, load_in_date, load_out_date, hall_name, address, city, notes, created_by, clients(name), project_types(name), venues(name)",
    )
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (projectError) throw new Error(projectError.message);
  if (!raw) return null;
  const project = raw as unknown as ExportProject & {
    id: string;
    created_by: string | null;
  };

  const { data: assignmentRows, error: assignmentError } = await supabase
    .from("project_assignments")
    .select("user_id")
    .eq("project_id", id);
  if (assignmentError) throw new Error(assignmentError.message);

  const items: ExportRawLine[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("project_items")
      .select(
        "quantity, subrent, asset_id, model_id, case_id, unit_cases(code, name), assets(asset_tag, name, kind, model_id, models(name, make)), models(name, make), suppliers(name)",
      )
      .eq("project_id", id)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    const batch = (data ?? []) as unknown as ExportRawLine[];
    items.push(...batch);
    if (batch.length < 1000) break;
  }

  const caseIds = [
    ...new Set(
      items
        .map((item) => item.case_id)
        .filter((caseId): caseId is string => Boolean(caseId)),
    ),
  ];
  const caseUnits: ExportCaseUnit[] = [];
  if (caseIds.length > 0) {
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("numbered_units")
        .select("id, case_id, model_id, status, models(name, make)")
        .in("case_id", caseIds)
        .is("deleted_at", null)
        .order("id")
        .range(from, from + 999);
      if (error) throw new Error(error.message);
      const batch = (data ?? []) as unknown as ExportCaseUnit[];
      caseUnits.push(...batch);
      if (batch.length < 1000) break;
    }
  }
  const unitsByCase = new Map<string, ExportCaseUnit[]>();
  for (const unit of caseUnits) {
    if (!unit.case_id) continue;
    const list = unitsByCase.get(unit.case_id) ?? [];
    list.push(unit);
    unitsByCase.set(unit.case_id, list);
  }
  const expandedItems: ExportLine[] = [];
  for (const item of items) {
    if (!item.case_id) {
      expandedItems.push(item);
      continue;
    }
    for (const row of summarizeCaseUnitsForExport(
      unitsByCase.get(item.case_id) ?? [],
    )) {
      expandedItems.push({
        quantity: row.quantity,
        subrent: false,
        asset_id: null,
        model_id: row.modelId,
        assets: null,
        models: { name: row.label, make: row.make },
        suppliers: null,
      });
    }
  }

  const crewIds = ((assignmentRows ?? []) as { user_id: string }[]).map(
    (row) => row.user_id,
  );
  const profileIds = [
    ...new Set([
      ...crewIds,
      ...(project.created_by ? [project.created_by] : []),
    ]),
  ];
  const names = new Map<string, string | null>();
  if (profileIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", profileIds);
    for (const row of (profiles ?? []) as {
      id: string;
      full_name: string | null;
    }[]) {
      names.set(row.id, row.full_name);
    }
  }
  const crew = crewIds
    .map((crewId) => names.get(crewId) ?? "")
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
  const pmName = project.created_by
    ? (names.get(project.created_by) ?? null)
    : null;

  return {
    jobId: project.job_id,
    eventName: project.event_name,
    status: project.status,
    generatedOn: formatDate(new Date().toISOString()),
    details: buildProjectDetails(project, pmName, crew),
    equipment: buildEquipmentRows(expandedItems),
  };
}

export type CalendarProject = {
  id: string;
  job_id: string;
  status: string;
  color: string | null;
  event_name: string | null;
  event_start_date: string | null;
  event_end_date: string | null;
  load_in_date: string | null;
  load_out_date: string | null;
  hall_name: string | null;
  created_by: string | null;
  clients: { name: string | null } | null;
  venues: { name: string | null } | null;
  pm_name: string | null;
  crew_names: string[];
};

export async function fetchCalendarProjects(): Promise<CalendarProject[]> {
  const BATCH = 1000;
  const projects: Omit<CalendarProject, "pm_name" | "crew_names">[] = [];
  for (let from = 0; ; from += BATCH) {
    const { data, error } = await supabase
      .from("projects")
      .select(
        "id, job_id, status, color, event_name, event_start_date, event_end_date, load_in_date, load_out_date, hall_name, created_by, clients(name), venues(name)",
      )
      .neq("status", "cancelled")
      .is("deleted_at", null)
      .order("load_in_date", { ascending: true })
      .order("id")
      .range(from, from + BATCH - 1);
    if (error) throw new Error(error.message);
    const batch = (data ?? []) as unknown as Omit<
      CalendarProject,
      "pm_name" | "crew_names"
    >[];
    projects.push(...batch);
    if (batch.length < BATCH) break;
  }

  const { data: assignments } = await supabase
    .from("project_assignments")
    .select("project_id, user_id");
  const crewByProject = new Map<string, string[]>();
  const userIds = new Set<string>();
  for (const row of (assignments ?? []) as {
    project_id: string;
    user_id: string;
  }[]) {
    const list = crewByProject.get(row.project_id) ?? [];
    list.push(row.user_id);
    crewByProject.set(row.project_id, list);
    userIds.add(row.user_id);
  }
  for (const project of projects) {
    if (project.created_by) userIds.add(project.created_by);
  }

  const names = new Map<string, string | null>();
  if (userIds.size > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", [...userIds]);
    for (const profile of (profiles ?? []) as {
      id: string;
      full_name: string | null;
    }[]) {
      names.set(profile.id, profile.full_name);
    }
  }

  return projects.map((project) => ({
    ...project,
    pm_name: project.created_by
      ? (names.get(project.created_by) ?? null)
      : null,
    crew_names: (crewByProject.get(project.id) ?? []).map(
      (id) => names.get(id) ?? "tech",
    ),
  }));
}

export type ProjectGearItem = {
  id: string;
  quantity: number;
  subrent: boolean;
  asset_id: string | null;
  model_id: string | null;
  case_id: string | null;
  kit_id: string | null;
  assets: {
    asset_tag: string | null;
    name: string | null;
    kind: string;
    status: string;
    model_id: string | null;
    models: { name: string | null; make: string | null } | null;
  } | null;
  models: { name: string | null; make: string | null } | null;
  unit_cases: { code: string; name: string } | null;
  kits: { code: string | null; name: string } | null;
  suppliers: { name: string | null } | null;
};

export type CheckoutRow = {
  id: string;
  asset_id: string | null;
  unit_id: string | null;
  model_id: string | null;
  quantity: number | null;
  quantity_in: number | null;
  checked_out_at: string | null;
  checked_in_at: string | null;
  numbered_units: { case_id: string | null } | null;
};

export async function fetchProjectGear(projectId: string): Promise<{
  items: ProjectGearItem[];
  checkouts: CheckoutRow[];
}> {
  const [itemsRes, checkoutsRes] = await Promise.all([
    supabase
      .from("project_items")
      .select(
        "id, quantity, subrent, asset_id, model_id, case_id, kit_id, assets(asset_tag, name, kind, status, model_id, models(name, make)), models(name, make), unit_cases(code, name), kits(code, name), suppliers(name)",
      )
      .eq("project_id", projectId)
      .order("created_at", { ascending: false }),
    supabase
      .from("checkouts")
      .select(
        "id, asset_id, unit_id, model_id, quantity, quantity_in, checked_out_at, checked_in_at, numbered_units(case_id)",
      )
      .eq("project_id", projectId)
      .order("checked_out_at", { ascending: false }),
  ]);
  if (itemsRes.error) throw new Error(itemsRes.error.message);
  return {
    items: (itemsRes.data ?? []) as unknown as ProjectGearItem[],
    checkouts: (checkoutsRes.data ?? []) as unknown as CheckoutRow[],
  };
}

export type GearRequestRow = {
  id: string;
  quantity: number;
  notes: string | null;
  status: "pending" | "approved" | "rejected" | "withdrawn";
  created_at: string;
  reviewed_at: string | null;
  review_note: string | null;
  asset_id: string | null;
  model_id: string | null;
  serialized_model_id: string | null;
  case_id: string | null;
  kit_id: string | null;
  subrent: boolean;
  supplier_id: string | null;
  assets: { asset_tag: string | null; name: string | null; kind: string } | null;
  models: { name: string | null; make: string | null } | null;
  unit_cases: { code: string | null; name: string | null } | null;
  kits: { code: string | null; name: string | null } | null;
};

export async function fetchProjectGearRequests(
  projectId: string,
): Promise<GearRequestRow[]> {
  const { data, error } = await supabase
    .from("project_gear_requests")
    .select(
      "id, quantity, notes, status, created_at, reviewed_at, review_note, asset_id, model_id, serialized_model_id, case_id, kit_id, subrent, supplier_id, assets(asset_tag, name, kind), models!project_gear_requests_model_id_fkey(name, make), unit_cases(code, name), kits(code, name)",
    )
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as GearRequestRow[];
}

export type AssetListRow = {
  id: string;
  model_id: string | null;
  asset_tag: string | null;
  name: string | null;
  kind: string;
  status: string;
  serial_number: string | null;
  quantity: number | null;
  min_stock: number | null;
  models: { name: string | null; make: string | null } | null;
  locations: { name: string | null } | null;
};

export type AssetLocationOption = {
  id: string;
  label: string;
  parentId: string | null;
};

export type AssetCategoryOption = {
  id: string;
  label: string;
  parentId: string | null;
};

export type AssetModelOption = {
  id: string;
  label: string;
  name: string;
  make: string | null;
  categoryId: string | null;
};

export type AssetFilterOptions = {
  locations: AssetLocationOption[];
  categories: AssetCategoryOption[];
  models: AssetModelOption[];
};

function withPaths(
  rows: { id: string; name: string; parent_id: string | null }[],
  separator: string,
) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const path = (
    row: { id: string; name: string; parent_id: string | null },
    seen = new Set<string>(),
  ): string => {
    if (!row.parent_id || seen.has(row.id)) return row.name;
    const parent = byId.get(row.parent_id);
    if (!parent) return row.name;
    seen.add(row.id);
    return `${path(parent, seen)}${separator}${row.name}`;
  };
  return rows
    .map((row) => ({ id: row.id, label: path(row), parentId: row.parent_id }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

let assetFilterOptionsPromise: Promise<AssetFilterOptions> | null = null;

async function loadAssetFilterOptions(): Promise<AssetFilterOptions> {
  const [locationRes, categoryRes, modelRes] = await Promise.all([
    supabase.from("locations").select("id, name, parent_id").is("deleted_at", null),
    supabase.from("categories").select("id, parent_id, name").is("deleted_at", null),
    supabase.from("models").select("id, name, make, category_id").is("deleted_at", null),
  ]);
  if (locationRes.error) throw new Error(locationRes.error.message);
  if (categoryRes.error) throw new Error(categoryRes.error.message);
  if (modelRes.error) throw new Error(modelRes.error.message);

  const locations = withPaths(
    (locationRes.data ?? []) as unknown as {
      id: string;
      name: string;
      parent_id: string | null;
    }[],
    " › ",
  );
  const categories = withPaths(
    (categoryRes.data ?? []) as unknown as {
      id: string;
      name: string;
      parent_id: string | null;
    }[],
    " / ",
  );
  const models = (
    (modelRes.data ?? []) as unknown as {
      id: string;
      name: string | null;
      make: string | null;
      category_id: string | null;
    }[]
  )
    .map((model) => ({
      id: model.id,
      label:
        [model.make, model.name].filter(Boolean).join(" ") ||
        model.name ||
        "Model",
      name: model.name ?? "",
      make: model.make,
      categoryId: model.category_id,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return { locations, categories, models };
}

export function fetchAssetFilterOptions(): Promise<AssetFilterOptions> {
  if (!assetFilterOptionsPromise) {
    assetFilterOptionsPromise = loadAssetFilterOptions().catch((err) => {
      assetFilterOptionsPromise = null;
      throw err;
    });
  }
  return assetFilterOptionsPromise;
}

const ASSET_LIST_SELECT =
  "id, model_id, asset_tag, name, kind, status, serial_number, quantity, min_stock, models(name, make), locations(name)";

const ASSET_BATCH = 1000;
const NO_MATCH_ID = "00000000-0000-0000-0000-000000000000";

export async function fetchAssets(
  filters: AssetFilters,
): Promise<{ rows: AssetListRow[]; total: number }> {
  const options = await fetchAssetFilterOptions();
  const cleanQ = filters.q.trim().replace(/[,%()]/g, " ");
  const low = filters.low;

  let categoryModelIds: string[] | null = null;
  if (filters.category) {
    const scope = subtreeIds(options.categories, filters.category);
    categoryModelIds = options.models
      .filter((model) => model.categoryId && scope.includes(model.categoryId))
      .map((model) => model.id);
  }

  const baseQuery = () => {
    let request = supabase
      .from("assets")
      .select(ASSET_LIST_SELECT)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .order("id");
    if (low) request = request.eq("kind", "bulk");
    else if (filters.kind) request = request.eq("kind", filters.kind);
    if (filters.status) request = request.eq("status", filters.status);
    if (filters.location === "none") {
      request = request.is("location_id", null);
    } else if (filters.location) {
      const ids = subtreeIds(options.locations, filters.location);
      request = request.in("location_id", ids.length > 0 ? ids : [NO_MATCH_ID]);
    }
    if (categoryModelIds) {
      request = request.in(
        "model_id",
        categoryModelIds.length > 0 ? categoryModelIds : [NO_MATCH_ID],
      );
    }
    if (filters.model) request = request.eq("model_id", filters.model);
    return request;
  };

  const fetchAll = async (modelIdsForSearch: string[] | null) => {
    const all: AssetListRow[] = [];
    for (let from = 0; ; from += ASSET_BATCH) {
      let request = baseQuery();
      if (cleanQ && modelIdsForSearch) {
        request = request.or(
          [
            `name.ilike.%${cleanQ}%`,
            `asset_tag.ilike.%${cleanQ}%`,
            `serial_number.ilike.%${cleanQ}%`,
            ...(modelIdsForSearch.length > 0
              ? [`model_id.in.(${modelIdsForSearch.join(",")})`]
              : []),
          ].join(","),
        );
      }
      const { data, error } = await request.range(
        from,
        from + ASSET_BATCH - 1,
      );
      if (error) throw new Error(error.message);
      const batch = (data ?? []) as unknown as AssetListRow[];
      all.push(...batch);
      if (batch.length < ASSET_BATCH) break;
    }
    return all;
  };

  let rows: AssetListRow[];
  if (cleanQ && filters.exact) {
    rows = await fetchAll(null);
    const exactModelIds = new Set(
      options.models
        .filter((model) => matchesExact(model.name, cleanQ))
        .map((model) => model.id),
    );
    rows = rows.filter(
      (asset) =>
        matchesExact(asset.name ?? "", cleanQ) ||
        matchesExact(asset.asset_tag ?? "", cleanQ) ||
        matchesExact(asset.serial_number ?? "", cleanQ) ||
        (asset.model_id != null && exactModelIds.has(asset.model_id)),
    );
  } else if (cleanQ) {
    const searchModelIds = options.models
      .filter((model) =>
        model.name.toLowerCase().includes(cleanQ.toLowerCase()),
      )
      .map((model) => model.id);
    rows = await fetchAll(searchModelIds);
  } else {
    rows = await fetchAll(null);
  }

  if (low) rows = rows.filter(isLowStock);
  return { rows, total: rows.length };
}

export type AssetPhoto = {
  id: string;
  url: string;
  is_primary: boolean;
};

export type AssetMaintenanceSchedule = {
  id: string;
  name: string;
  type: string;
  frequency: string;
  interval: number;
  last_done_date: string | null;
  next_due_date: string | null;
  notes: string | null;
};

export type AssetMaintenanceRecord = {
  id: string;
  type: string;
  date: string;
  cost: number | null;
  performed_by: string | null;
  description: string | null;
};

export type AssetBooking = {
  id: string;
  quantity: number;
  project_id: string;
  job_id: string;
  event_name: string | null;
  client_name: string | null;
  load_in_date: string | null;
  load_out_date: string | null;
  status: string;
};

export type AssetDetail = {
  id: string;
  model_id: string | null;
  asset_tag: string | null;
  name: string | null;
  kind: string;
  status: string;
  condition: string | null;
  ownership: string | null;
  serial_number: string | null;
  barcode: string | null;
  supplier_serial: string | null;
  quantity: number | null;
  min_stock: number | null;
  notes: string | null;
  warranty_until: string | null;
  case_number: string | null;
  purchase_cost: number | null;
  custom_fields: Record<string, unknown> | null;
  created_at: string | null;
  models: {
    name: string | null;
    make: string | null;
    category_id: string | null;
    day_rate: number | null;
    week_rate: number | null;
  } | null;
  category_name: string | null;
  locations: { name: string | null } | null;
  purchases: {
    invoice_no: string | null;
    purchase_date: string | null;
    total_cost: number | null;
    suppliers: { name: string | null } | null;
  } | null;
  kit: { id: string; name: string } | null;
  images: AssetPhoto[];
  schedules: AssetMaintenanceSchedule[];
  maintenance_records: AssetMaintenanceRecord[];
  bookings: AssetBooking[];
};

function assetPhotoUrl(path: string): string {
  const base = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
  return `${base}/storage/v1/object/public/asset-images/${path}`;
}

export async function fetchAsset(id: string): Promise<AssetDetail | null> {
  const [assetRes, imagesRes, schedulesRes, recordsRes, kitRes] =
    await Promise.all([
      supabase
        .from("assets")
        .select(
          "id, model_id, asset_tag, name, kind, status, condition, ownership, serial_number, barcode, supplier_serial, quantity, min_stock, notes, warranty_until, case_number, purchase_cost, custom_fields, created_at, models(name, make, category_id, day_rate, week_rate), locations(name), purchases(invoice_no, purchase_date, total_cost, suppliers(name))",
        )
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("asset_images")
        .select("id, storage_path, is_primary")
        .eq("asset_id", id)
        .order("created_at"),
      supabase
        .from("maintenance_schedules")
        .select(
          "id, name, type, frequency, interval, last_done_date, next_due_date, notes",
        )
        .eq("asset_id", id)
        .order("next_due_date"),
      supabase
        .from("maintenance_records")
        .select("id, type, date, cost, performed_by, description")
        .eq("asset_id", id)
        .order("date", { ascending: false })
        .limit(25),
      supabase
        .from("kit_items")
        .select("kits(id, name)")
        .eq("asset_id", id)
        .maybeSingle(),
    ]);

  if (assetRes.error) throw new Error(assetRes.error.message);
  if (!assetRes.data) return null;
  const asset = assetRes.data as unknown as Omit<
    AssetDetail,
    | "category_name"
    | "kit"
    | "images"
    | "schedules"
    | "maintenance_records"
    | "bookings"
  >;

  let bookingQuery = supabase
    .from("project_items")
    .select(
      "id, quantity, projects!inner(id, job_id, event_name, load_in_date, load_out_date, status, deleted_at, clients(name))",
    )
    .in("projects.status", ["draft", "confirmed", "prep", "on_site"])
    .is("projects.deleted_at", null);
  if (asset.model_id) {
    bookingQuery = bookingQuery.or(
      `asset_id.eq.${asset.id},and(model_id.eq.${asset.model_id},asset_id.is.null)`,
    );
  } else {
    bookingQuery = bookingQuery.eq("asset_id", asset.id);
  }

  const [categoryRes, bookingsRes] = await Promise.all([
    asset.models?.category_id
      ? supabase
          .from("categories")
          .select("name")
          .eq("id", asset.models.category_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    bookingQuery,
  ]);

  const kitRaw = kitRes.data?.kits as unknown as
    | { id: string; name: string | null }
    | null
    | undefined;
  const kit =
    kitRaw && kitRaw.name ? { id: kitRaw.id, name: kitRaw.name } : null;

  const today = companyDay();
  const bookings = (
    (bookingsRes.data ?? []) as unknown as {
      id: string;
      quantity: number;
      projects: {
        id: string;
        job_id: string;
        event_name: string | null;
        load_in_date: string | null;
        load_out_date: string | null;
        status: string;
        clients: { name: string | null } | null;
      } | null;
    }[]
  )
    .flatMap((row): AssetBooking[] => {
      const project = row.projects;
      if (!project) return [];
      if (
        project.load_out_date &&
        project.load_out_date.slice(0, 10) < today
      ) {
        return [];
      }
      return [
        {
          id: row.id,
          quantity: row.quantity ?? 1,
          project_id: project.id,
          job_id: project.job_id,
          event_name: project.event_name,
          client_name: project.clients?.name ?? null,
          load_in_date: project.load_in_date,
          load_out_date: project.load_out_date,
          status: project.status,
        },
      ];
    })
    .sort((a, b) =>
      (a.load_in_date ?? "").localeCompare(b.load_in_date ?? ""),
    );

  return {
    ...asset,
    category_name:
      (categoryRes.data as unknown as { name: string | null } | null)?.name ??
      null,
    kit,
    images: (
      (imagesRes.data ?? []) as unknown as {
        id: string;
        storage_path: string;
        is_primary: boolean;
      }[]
    ).map((image) => ({
      id: image.id,
      url: assetPhotoUrl(image.storage_path),
      is_primary: image.is_primary,
    })),
    schedules: (schedulesRes.data ?? []) as unknown as AssetMaintenanceSchedule[],
    maintenance_records: (recordsRes.data ??
      []) as unknown as AssetMaintenanceRecord[],
    bookings,
  };
}

export type KitListRow = {
  id: string;
  code: string;
  name: string;
  categories: { name: string | null; parent_id?: string | null } | null;
  tags: string[];
};

export async function fetchKits(): Promise<KitListRow[]> {
  const [kitsRes, itemsRes] = await Promise.all([
    supabase
      .from("kits")
      .select("id, code, name, categories(name, parent_id)")
      .is("deleted_at", null)
      .order("name")
      .limit(200),
    supabase
      .from("kit_items")
      .select("kit_id, assets(asset_tag, name, models(name))")
      .limit(2000),
  ]);
  if (kitsRes.error) throw new Error(kitsRes.error.message);
  const byKit = new Map<string, string[]>();
  for (const row of ((itemsRes.data ?? []) as unknown as {
    kit_id: string;
    assets: { asset_tag: string | null; name: string | null; models: { name: string | null } | null } | null;
  }[])) {
    if (!row.assets) continue;
    const tag =
      row.assets.asset_tag ||
      row.assets.name ||
      row.assets.models?.name ||
      "Asset";
    const list = byKit.get(row.kit_id) ?? [];
    list.push(tag);
    byKit.set(row.kit_id, list);
  }
  return ((kitsRes.data ?? []) as unknown as Omit<KitListRow, "tags">[]).map(
    (kit) => ({
      ...kit,
      tags: byKit.get(kit.id) ?? [],
    }),
  );
}

export type KitDetail = {
  id: string;
  code: string;
  name: string;
  notes: string | null;
  categories: { name: string | null } | null;
  items: {
    id: string;
    name: string | null;
    asset_tag: string | null;
    model: string | null;
    status: string;
  }[];
};

export async function fetchKit(id: string): Promise<KitDetail | null> {
  const { data: kit, error } = await supabase
    .from("kits")
    .select("id, code, name, notes, categories(name)")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!kit) return null;
  const { data: items } = await supabase
    .from("kit_items")
    .select(
      "asset_id, assets(id, asset_tag, name, status, models(name))",
    )
    .eq("kit_id", id);
  const mapped = ((items ?? []) as unknown as {
    asset_id: string;
    assets: {
      id: string;
      asset_tag: string | null;
      name: string | null;
      status: string;
      models: { name: string | null } | null;
    } | null;
  }[])
    .filter((row) => Boolean(row.assets))
    .map((row) => ({
      id: row.assets!.id,
      name: row.assets!.name,
      asset_tag: row.assets!.asset_tag,
      model: row.assets!.models?.name ?? null,
      status: row.assets!.status,
    }));
  return {
    ...(kit as unknown as Omit<KitDetail, "items">),
    items: mapped,
  };
}

export type UnitRow = {
  id: string;
  code: string;
  serial_number: string | null;
  status: string;
  models: { name: string | null; make: string | null } | null;
  locations: { name: string | null } | null;
  unit_cases: {
    code: string | null;
    name: string | null;
    locations?: { name: string | null } | null;
  } | null;
};

export type UnitModelSummary = {
  modelId: string;
  label: string;
  categoryName: string | null;
  categoryCode: string | null;
  count: number;
};

export async function fetchUnitModels(): Promise<UnitModelSummary[]> {
  const { data: modelRows, error: modelError } = await supabase
    .from("models")
    .select("id, name, make, categories(name, code)")
    .is("deleted_at", null)
    .order("name");
  if (modelError) throw new Error(modelError.message);

  const counts = new Map<string, number>();
  const BATCH = 1000;
  for (let from = 0; ; from += BATCH) {
    const { data, error } = await supabase
      .from("numbered_units")
      .select("model_id")
      .is("deleted_at", null)
      .order("id")
      .range(from, from + BATCH - 1);
    if (error) throw new Error(error.message);
    const batch = (data ?? []) as { model_id: string | null }[];
    for (const row of batch) {
      if (!row.model_id) continue;
      counts.set(row.model_id, (counts.get(row.model_id) ?? 0) + 1);
    }
    if (batch.length < BATCH) break;
  }

  return (
    (modelRows ?? []) as unknown as {
      id: string;
      name: string | null;
      make: string | null;
      categories: { name: string | null; code: string | null } | null;
    }[]
  )
    .map((model) => ({
      modelId: model.id,
      label: [model.make, model.name].filter(Boolean).join(" ") || "—",
      categoryName: model.categories?.name ?? null,
      categoryCode: model.categories?.code ?? null,
      count: counts.get(model.id) ?? 0,
    }))
    .filter((model) => model.count > 0)
    .sort((a, b) => a.label.localeCompare(b.label));
}

export async function fetchUnits(
  page: number,
  query = "",
  modelId?: string,
): Promise<{ rows: UnitRow[]; total: number }> {
  const PAGE = 100;
  const from = (Math.max(1, page) - 1) * PAGE;
  let request = supabase
    .from("numbered_units")
    .select(
      "id, code, serial_number, status, models(name, make), locations(name), unit_cases(code, name, locations(name))",
      { count: "exact" },
    )
    .is("deleted_at", null)
    .order("code")
    .order("id");
  if (modelId) request = request.eq("model_id", modelId);
  const clean = query.trim().replace(/[,%()]/g, " ");
  if (clean) {
    request = request.or(
      `code.ilike.%${clean}%,serial_number.ilike.%${clean}%`,
    );
  }
  const { data, count, error } = await request.range(from, from + PAGE - 1);
  if (error) throw new Error(error.message);
  return {
    rows: (data ?? []) as unknown as UnitRow[],
    total: count ?? 0,
  };
}

export type CaseRow = {
  id: string;
  code: string;
  name: string;
  locations: { name: string | null } | null;
  unitCodes: string[];
  units: number;
};

export async function fetchCases(): Promise<CaseRow[]> {
  const [casesRes, unitsRes] = await Promise.all([
    supabase
      .from("unit_cases")
      .select("id, code, name, locations(name)")
      .is("deleted_at", null)
      .order("code")
      .limit(500),
    supabase
      .from("numbered_units")
      .select("case_id, code")
      .is("deleted_at", null)
      .order("code")
      .limit(5000),
  ]);
  if (casesRes.error) throw new Error(casesRes.error.message);
  const codesByCase = new Map<string, string[]>();
  for (const row of (unitsRes.data ?? []) as {
    case_id: string | null;
    code: string | null;
  }[]) {
    if (!row.case_id || !row.code) continue;
    const list = codesByCase.get(row.case_id) ?? [];
    list.push(row.code);
    codesByCase.set(row.case_id, list);
  }
  return ((casesRes.data ?? []) as unknown as Omit<CaseRow, "unitCodes" | "units">[]).map(
    (unitCase) => {
      const unitCodes = codesByCase.get(unitCase.id) ?? [];
      return {
        ...unitCase,
        unitCodes,
        units: unitCodes.length,
      };
    },
  );
}

export type DashboardStats = {
  assets: number | null;
  kits: number | null;
  units: number | null;
  cases: number | null;
  activeProjects: number | null;
  assignedProjects: number | null;
};

async function countQuery(
  build: () => PromiseLike<{ count: number | null; error: unknown }>,
): Promise<number | null> {
  const { count, error } = await build();
  return error ? null : (count ?? 0);
}

export async function fetchDashboardStats(
  role: string | null,
  userId: string,
): Promise<DashboardStats> {
  const pm = isPmLike(role);
  const tech = isTech(role);
  const [assets, kits, units, cases, activeProjects, assignedProjects] =
    await Promise.all([
      countQuery(() =>
        supabase
          .from("assets")
          .select("id", { count: "exact", head: true })
          .is("deleted_at", null),
      ),
      countQuery(() =>
        supabase
          .from("kits")
          .select("id", { count: "exact", head: true })
          .is("deleted_at", null),
      ),
      countQuery(() =>
        supabase
          .from("numbered_units")
          .select("id", { count: "exact", head: true })
          .is("deleted_at", null),
      ),
      countQuery(() =>
        supabase
          .from("unit_cases")
          .select("id", { count: "exact", head: true })
          .is("deleted_at", null),
      ),
      pm
        ? countQuery(() =>
            supabase
              .from("projects")
              .select("id", { count: "exact", head: true })
              .is("deleted_at", null)
              .in("status", ["draft", "confirmed", "prep", "on_site"]),
          )
        : Promise.resolve(null),
      tech || pm
        ? countQuery(() =>
            supabase
              .from("project_assignments")
              .select("project_id", { count: "exact", head: true })
              .eq("user_id", userId),
          )
        : Promise.resolve(null),
    ]);
  return {
    assets,
    kits,
    units,
    cases,
    activeProjects,
    assignedProjects,
  };
}
