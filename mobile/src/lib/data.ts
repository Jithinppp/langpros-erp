import { isInvLike, isPmLike, isTech } from "./roles";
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
  project_types: { name: string | null } | null;
  venues: { name: string | null } | null;
};

const PROJECT_FIELDS =
  "id, job_id, status, event_name, event_start_date, event_end_date, load_in_date, load_out_date, venue, hall_name, address, city, clients(name), project_types(name), venues(name)";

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
};

export async function fetchProject(id: string): Promise<ProjectDetail | null> {
  const { data, error } = await supabase
    .from("projects")
    .select(`${PROJECT_FIELDS}, notes, gmap_url, created_by`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as unknown as ProjectDetail | null) ?? null;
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
  } | null;
  models: { name: string | null; make: string | null } | null;
  unit_cases: { code: string; name: string } | null;
  kits: { name: string } | null;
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
};

export async function fetchProjectGear(projectId: string): Promise<{
  items: ProjectGearItem[];
  checkouts: CheckoutRow[];
}> {
  const [itemsRes, checkoutsRes] = await Promise.all([
    supabase
      .from("project_items")
      .select(
        "id, quantity, subrent, asset_id, model_id, case_id, kit_id, assets(asset_tag, name, kind, status), models(name, make), unit_cases(code, name), kits(name), suppliers(name)",
      )
      .eq("project_id", projectId)
      .order("created_at", { ascending: false }),
    supabase
      .from("checkouts")
      .select(
        "id, asset_id, unit_id, model_id, quantity, quantity_in, checked_out_at, checked_in_at",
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

export type AssetListRow = {
  id: string;
  asset_tag: string | null;
  name: string | null;
  kind: string;
  status: string;
  serial_number: string | null;
  quantity: number | null;
  models: { name: string | null; make: string | null } | null;
  locations: { name: string | null } | null;
};

export async function fetchAssets(
  query = "",
  kind = "",
  page = 1,
): Promise<{ rows: AssetListRow[]; total: number }> {
  const PAGE = 50;
  const from = (Math.max(1, page) - 1) * PAGE;
  let request = supabase
    .from("assets")
    .select(
      "id, asset_tag, name, kind, status, serial_number, quantity, models(name, make), locations(name)",
      { count: "exact" },
    )
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("id");
  if (kind) request = request.eq("kind", kind);
  const clean = query.trim().replace(/[,%()]/g, " ");
  if (clean) {
    const { data: modelHits } = await supabase
      .from("models")
      .select("id")
      .ilike("name", `%${clean}%`);
    const modelIds = (modelHits ?? []).map((model) => model.id as string);
    request = request.or(
      [
        `name.ilike.%${clean}%`,
        `asset_tag.ilike.%${clean}%`,
        `serial_number.ilike.%${clean}%`,
        ...(modelIds.length > 0
          ? [`model_id.in.(${modelIds.join(",")})`]
          : []),
      ].join(","),
    );
  }
  const { data, count, error } = await request.range(from, from + PAGE - 1);
  if (error) throw new Error(error.message);
  return {
    rows: (data ?? []) as unknown as AssetListRow[],
    total: count ?? 0,
  };
}

export type AssetDetail = {
  id: string;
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
  models: { name: string | null; make: string | null } | null;
  locations: { name: string | null } | null;
  purchases: {
    invoice_no: string | null;
    purchase_date: string | null;
    total_cost: number | null;
    suppliers: { name: string | null } | null;
  } | null;
};

export async function fetchAsset(id: string): Promise<AssetDetail | null> {
  const { data, error } = await supabase
    .from("assets")
    .select(
      "id, asset_tag, name, kind, status, condition, ownership, serial_number, barcode, supplier_serial, quantity, min_stock, notes, warranty_until, case_number, purchase_cost, models(name, make), locations(name), purchases(invoice_no, purchase_date, total_cost, suppliers(name))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as unknown as AssetDetail | null) ?? null;
}

export type KitListRow = {
  id: string;
  name: string;
  categories: { name: string | null; parent_id?: string | null } | null;
  contents: string[];
};

export async function fetchKits(): Promise<KitListRow[]> {
  const [kitsRes, itemsRes] = await Promise.all([
    supabase
      .from("kits")
      .select("id, name, categories(name, parent_id)")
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
    const label =
      [row.assets.asset_tag, row.assets.name ?? row.assets.models?.name]
        .filter(Boolean)
        .join(" · ") || "Asset";
    const list = byKit.get(row.kit_id) ?? [];
    list.push(label);
    byKit.set(row.kit_id, list);
  }
  return ((kitsRes.data ?? []) as unknown as Omit<KitListRow, "contents">[]).map(
    (kit) => ({
      ...kit,
      contents: byKit.get(kit.id) ?? [],
    }),
  );
}

export type KitDetail = {
  id: string;
  name: string;
  notes: string | null;
  categories: { name: string | null } | null;
  items: { id: string; label: string; status: string }[];
};

export async function fetchKit(id: string): Promise<KitDetail | null> {
  const { data: kit, error } = await supabase
    .from("kits")
    .select("id, name, notes, categories(name)")
    .eq("id", id)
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
      label:
        [row.assets!.asset_tag, row.assets!.name ?? row.assets!.models?.name]
          .filter(Boolean)
          .join(" · ") || "Asset",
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

export async function fetchUnits(
  page: number,
  query = "",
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
  const inv = isInvLike(role);
  const tech = isTech(role);
  const pm = isPmLike(role);
  const [assets, kits, units, cases, activeProjects, assignedProjects] =
    await Promise.all([
      inv
        ? countQuery(() =>
            supabase
              .from("assets")
              .select("id", { count: "exact", head: true })
              .is("deleted_at", null),
          )
        : Promise.resolve(null),
      inv
        ? countQuery(() =>
            supabase.from("kits").select("id", { count: "exact", head: true }),
          )
        : Promise.resolve(null),
      inv
        ? countQuery(() =>
            supabase
              .from("numbered_units")
              .select("id", { count: "exact", head: true })
              .is("deleted_at", null),
          )
        : Promise.resolve(null),
      inv
        ? countQuery(() =>
            supabase
              .from("unit_cases")
              .select("id", { count: "exact", head: true }),
          )
        : Promise.resolve(null),
      inv || pm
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
