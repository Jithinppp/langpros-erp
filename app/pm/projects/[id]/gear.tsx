import EmptyState from "@/components/empty-state";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import LineEditor from "@/components/line-editor";
import SubrentAddForm from "@/components/subrent-add-form";
import GearFilters from "@/components/gear-filters";
import GearAddTable, { type GearAddRow } from "@/components/gear-add-table";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import GearRemoveButton from "@/components/gear-remove-button";
import Pagination from "@/components/pagination";
import LineForm from "@/components/line-form";
import GearLineGroup from "@/components/gear-line-group";
import { groupSerializedAssets, groupGearLines } from "@/lib/serialized-grouping";
import { windowsOverlap } from "@/lib/schedule";
import type { ProjectStatus } from "@/lib/types";

type LineRow = {
  id: string;
  quantity: number;
  subrent: boolean;
  notes: string | null;
  asset_id: string | null;
  model_id: string | null;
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
};

type AssetHit = {
  id: string;
  asset_tag: string | null;
  name: string | null;
  kind: string;
  model_id: string | null;
  parent_kit_id: string | null;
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

const KINDS = [
  { value: "", label: "Everything" },
  { value: "kit", label: "Kits" },
  { value: "serialized", label: "Serialized items" },
  { value: "bulk", label: "Bulk stock" },
  { value: "units", label: "Numbered units" },
];

const active = (status: ProjectStatus) =>
  status !== "completed" && status !== "cancelled";

type ClashingProject = {
  status: ProjectStatus;
  load_in_date: string | null;
  load_out_date: string | null;
};

export default async function GearSection({
  project,
  isPM,
  cat,
  kind,
  lineq,
  page,
  lpage,
}: {
  project: {
    id: string;
    status: ProjectStatus;
    load_in_date: string | null;
    load_out_date: string | null;
  };
  isPM: boolean;
  cat?: string;
  kind?: string;
  lineq?: string;
  page?: string;
  lpage?: string;
}) {
  const supabase = await createServerClient();
  const area = await areaBase();
  const cleanQ = lineq?.trim().replace(/[,%()]/g, " ") || "";
  const frozen = !active(project.status);
  const kindFilter = KINDS.some((option) => option.value === kind)
    ? (kind ?? "")
    : "";

  const [{ data: items }, { data: checkoutData }, { data: categories }, { data: subrentData }] =
    await Promise.all([
      supabase
        .from("project_items")
        .select(
          "id, quantity, subrent, notes, asset_id, model_id, supplier_id, suppliers(name), assets(asset_tag, name, kind, model_id, quantity, status, models(name, make)), models(name, make)",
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
        .order("name"),
      supabase
        .from("subrent_inventory")
        .select(
          "*, models(name, make), suppliers(name)",
        )
        .eq("status", "active")
        .is("deleted_at", null),
    ]);
  const lines = (items ?? []) as unknown as LineRow[];
  const checkouts = checkoutData;
  const subrentInventory =
    ((subrentData ?? []) as unknown as SubrentInventoryItem[]) ?? [];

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

  // How much own stock each count line can still draw on, for the
  // "not enough" badge. One query per kind, not one per line.
  const lineFree = new Map<string, number>();
  const bulkLineIds = [
    ...new Set(
      lines
        .filter((l) => l.assets?.kind === "bulk" && l.asset_id && !l.subrent)
        .map((l) => l.asset_id!),
    ),
  ];
  const modelLineIds = [
    ...new Set(
      lines.filter((l) => l.model_id && !l.subrent).map((l) => l.model_id!),
    ),
  ];

  type CommittedRow = {
    asset_id?: string | null;
    model_id?: string | null;
    quantity: number;
    projects: ClashingProject | null;
  };

  const [bulkCommitted, modelCommitted, unitRows] = await Promise.all([
    bulkLineIds.length > 0
      ? fetchAllRows<CommittedRow>((from, to) =>
          supabase
            .from("project_items")
            .select("asset_id, quantity, projects(status, load_in_date, load_out_date)")
            .neq("project_id", project.id)
            .eq("subrent", false)
            .in("asset_id", bulkLineIds)
            .order("id")
            .range(from, to),
        )
      : Promise.resolve({ data: [] as CommittedRow[] }),
    modelLineIds.length > 0
      ? fetchAllRows<CommittedRow>((from, to) =>
          supabase
            .from("project_items")
            .select("model_id, quantity, projects(status, load_in_date, load_out_date)")
            .neq("project_id", project.id)
            .eq("subrent", false)
            .in("model_id", modelLineIds)
            .order("id")
            .range(from, to),
        )
      : Promise.resolve({ data: [] as CommittedRow[] }),
    modelLineIds.length > 0
      ? fetchAllRows<{ model_id: string }>((from, to) =>
          supabase
            .from("numbered_units")
            .select("model_id")
            .in("model_id", modelLineIds)
            .in("status", ["available", "checked_out"])
            .is("deleted_at", null)
            .order("id")
            .range(from, to),
        )
      : Promise.resolve({ data: [] as { model_id: string }[] }),
  ]);

  const unitsPerModel = new Map<string, number>();
  for (const unit of unitRows.data) {
    unitsPerModel.set(
      unit.model_id,
      (unitsPerModel.get(unit.model_id) ?? 0) + 1,
    );
  }

  const committedFor = (
    rows: CommittedRow[],
    key: "asset_id" | "model_id",
    id: string,
  ) =>
    rows
      .filter(
        (row) =>
          row[key] === id &&
          row.projects &&
          active(row.projects.status) &&
          windowsOverlap(
            project.load_in_date,
            project.load_out_date,
            row.projects.load_in_date,
            row.projects.load_out_date,
          ),
      )
      .reduce((sum, row) => sum + row.quantity, 0);

  for (const line of lines) {
    if (line.subrent) continue;
    if (line.assets?.kind === "bulk" && line.asset_id) {
      lineFree.set(
        line.id,
        line.assets.status === "available"
          ? Math.max(
              0,
              (line.assets.quantity ?? 0) -
                committedFor(bulkCommitted.data, "asset_id", line.asset_id),
            )
          : 0,
      );
    } else if (line.model_id) {
      lineFree.set(
        line.id,
        Math.max(
          0,
          (unitsPerModel.get(line.model_id) ?? 0) -
            committedFor(modelCommitted.data, "model_id", line.model_id),
        ),
      );
    }
  }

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

  // ---- browse list (PM, not frozen) ----
  const showAssets = kindFilter !== "units";
  const showUnits = kindFilter === "units" || kindFilter === "";

  const [assetBrowse, modelBrowse] = await Promise.all([
    showAssets
      ? fetchAllRows<AssetHit>((from, to) =>
          supabase
            .from("assets")
            .select(
              "id, asset_tag, name, kind, model_id, parent_kit_id, quantity, status, models(name, make, category_id, weight_kg, dimensions, day_rate, replacement_cost)",
            )
            .order("name")
            .order("id")
            .range(from, to),
        )
      : Promise.resolve({ data: [] as AssetHit[], error: null }),
    showUnits
      ? fetchAllRows<ModelHit>((from, to) =>
          supabase
            .from("models")
            .select("id, name, make, category_id, weight_kg, dimensions, day_rate, replacement_cost")
            .order("name")
            .order("id")
            .range(from, to),
        )
      : Promise.resolve({ data: [] as ModelHit[], error: null }),
  ]);

  const assetMatches = assetBrowse.data.filter((hit) => {
    // Kit members are not individually addable — they leave stock only
    // when INV dismantles the kit. Kits themselves have no parent.
    if (hit.parent_kit_id) return false;
    if (kindFilter && hit.kind !== kindFilter) return false;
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

  // The "Serialized items" filter groups by model so a PM can add 30 iDesks in
  // one count instead of ticking 30 rows; everything else keeps its row.
  const serializedView = kindFilter === "serialized";
  const serializedBrowseItems = serializedView
    ? groupSerializedAssets(assetMatches)
    : [];

  // The gear list paginates 10 lines and the browse rows 15, separately.
  const PAGE = 15;
  const LINE_PAGE = 10;

  // Serialized lines collapse into groups, so paginate display items (a group
  // is one row) rather than the raw lines. "returned" means checked in and not
  // currently out again, matching the per-line badge.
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
  const gearDisplayItems = groupGearLines(
    lines,
    openAssetIds,
    returnedAssetIds,
  );
  const linePages = Math.max(1, Math.ceil(gearDisplayItems.length / LINE_PAGE));
  const lineRequested = Number.parseInt(lpage ?? "1", 10);
  const linePageNumber = Math.min(
    Math.max(Number.isFinite(lineRequested) ? lineRequested : 1, 1),
    linePages,
  );
  const visibleDisplayItems = gearDisplayItems.slice(
    (linePageNumber - 1) * LINE_PAGE,
    linePageNumber * LINE_PAGE,
  );

  // Browse rows paginate together: assets first, then numbered-unit models.
  // The serialized view paginates its grouped model rows instead.
  const total = serializedView
    ? serializedBrowseItems.length
    : assetMatches.length + modelMatches.length;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const requested = Number.parseInt(page ?? "1", 10);
  const pageNumber = Math.min(
    Math.max(Number.isFinite(requested) ? requested : 1, 1),
    pages,
  );
  const start = (pageNumber - 1) * PAGE;
  const assetHits = serializedView
    ? []
    : assetMatches.slice(start, start + PAGE);
  const modelHits = serializedView
    ? []
    : modelMatches.slice(
        Math.max(0, start - assetMatches.length),
        Math.max(0, start + PAGE - assetMatches.length),
      );
  const visibleBrowseItems = serializedView
    ? serializedBrowseItems.slice(start, start + PAGE)
    : [];

  const pageHrefFor = (next: { page?: number; lpage?: number }) => {
    const params = new URLSearchParams();
    if (cat) params.set("cat", cat);
    if (kindFilter) params.set("kind", kindFilter);
    if (lineq) params.set("lineq", lineq);
    const p = next.page ?? pageNumber;
    const lp = next.lpage ?? linePageNumber;
    if (p > 1) params.set("page", String(p));
    if (lp > 1) params.set("lpage", String(lp));
    return areaHref(
      `/pm/projects/${project.id}${params.size ? `?${params}` : ""}`,
      area,
    );
  };
  const pageHref = (n: number) => pageHrefFor({ page: n });
  // Jump back to the top of the gear list so page 2 opens where the list is,
  // not down at the Add gear card.
  const lineHref = (n: number) => `${pageHrefFor({ lpage: n })}#gear-list`;

  // Which browsed assets are already booked on an overlapping job (kits
  // through their children as well as themselves)?
  const bookedById = new Map<string, string>();
  const clashByCandidate = new Map<string, string>();
  const childToKit = new Map<string, string>();
  if (assetHits.length > 0 && isPM && !frozen) {
    const kitIds = assetHits.filter((h) => h.kind === "kit").map((h) => h.id);
    if (kitIds.length > 0) {
      const { data: children } = await supabase
        .from("assets")
        .select("id, parent_kit_id")
        .in("parent_kit_id", kitIds);
      for (const child of children ?? []) {
        childToKit.set(child.id, child.parent_kit_id!);
      }
    }
    const clashIds = [
      ...new Set([
        ...assetHits.flatMap((hit) => [hit.id]),
        ...[...childToKit.keys()],
      ]),
    ];
    const { data: booked } = await supabase
      .from("project_items")
      .select("asset_id, projects(job_id, status, load_in_date, load_out_date)")
      .in("asset_id", clashIds)
      .neq("project_id", project.id);
    for (const row of (booked ?? []) as {
      asset_id: string;
      projects: {
        job_id: string;
        status: ProjectStatus;
        load_in_date: string | null;
        load_out_date: string | null;
      } | null;
    }[]) {
      if (
        row.projects &&
        active(row.projects.status) &&
        windowsOverlap(
          project.load_in_date,
          project.load_out_date,
          row.projects.load_in_date,
          row.projects.load_out_date,
        ) &&
        !bookedById.has(row.asset_id)
      ) {
        bookedById.set(row.asset_id, row.projects.job_id);
      }
    }
    // Resolve per candidate: itself, or any of its children booked.
    for (const hit of assetHits) {
      let job = bookedById.get(hit.id) ?? null;
      if (!job && hit.kind === "kit") {
        for (const [child, kit] of childToKit) {
          if (kit === hit.id && bookedById.has(child)) {
            job = bookedById.get(child)!;
            break;
          }
        }
      }
      if (job) clashByCandidate.set(hit.id, job);
    }
  }

  // Free stock per browsed bulk asset on this window.
  const bulkFree = new Map<string, number>();
  const bulkIds = assetHits.filter((h) => h.kind === "bulk").map((h) => h.id);
  if (bulkIds.length > 0 && isPM && !frozen) {
    const { data: committed } = await fetchAllRows<{
      asset_id: string;
      quantity: number;
      projects: ClashingProject | null;
    }>((from, to) =>
      supabase
        .from("project_items")
        .select("asset_id, quantity, projects(status, load_in_date, load_out_date)")
        .neq("project_id", project.id)
        .eq("subrent", false)
        .in("asset_id", bulkIds)
        .order("id")
        .range(from, to),
    );
    for (const hit of assetHits.filter((h) => h.kind === "bulk")) {
      const used = committed.filter(
        (row) =>
          row.asset_id === hit.id &&
          row.projects &&
          active(row.projects.status) &&
          windowsOverlap(
            project.load_in_date,
            project.load_out_date,
            row.projects.load_in_date,
            row.projects.load_out_date,
          ),
      );
      bulkFree.set(
        hit.id,
        hit.status === "available"
          ? Math.max(
              0,
              (hit.quantity ?? 0) - used.reduce((s, r) => s + r.quantity, 0),
            )
          : 0,
      );
    }
  }

  // Free units per browsed model on this window.
  const unitFree = new Map<string, number>();
  if (modelHits.length > 0 && isPM && !frozen) {
    const modelIds = modelHits.map((m) => m.id);
    const [{ data: committed }, { data: units }] = await Promise.all([
      fetchAllRows<{
        model_id: string;
        quantity: number;
        projects: ClashingProject | null;
      }>((from, to) =>
        supabase
          .from("project_items")
          .select("model_id, quantity, projects(status, load_in_date, load_out_date)")
          .neq("project_id", project.id)
          .eq("subrent", false)
          .in("model_id", modelIds)
          .order("id")
          .range(from, to),
      ),
      fetchAllRows<{ model_id: string }>((from, to) =>
        supabase
          .from("numbered_units")
          .select("model_id")
          .in("model_id", modelIds)
          .in("status", ["available", "checked_out"])
          .is("deleted_at", null)
          .order("id")
          .range(from, to),
      ),
    ]);
    const unitsPer = new Map<string, number>();
    for (const unit of units) {
      unitsPer.set(unit.model_id, (unitsPer.get(unit.model_id) ?? 0) + 1);
    }
    for (const model of modelHits) {
      const used = committed.filter(
        (row) =>
          row.model_id === model.id &&
          row.projects &&
          active(row.projects.status) &&
          windowsOverlap(
            project.load_in_date,
            project.load_out_date,
            row.projects.load_in_date,
            row.projects.load_out_date,
          ),
      );
      unitFree.set(
        model.id,
        Math.max(0, (unitsPer.get(model.id) ?? 0) - used.reduce((s, r) => s + r.quantity, 0)),
      );
    }
  }

  const addRows: GearAddRow[] = [
    ...assetHits
      .filter((hit) => hit.kind !== "bulk" || (bulkFree.get(hit.id) ?? 0) > 0)
      .map((hit) => ({
        key: `a:${hit.id}`,
        asset_id: hit.id,
        label:
          [hit.asset_tag, hit.name ?? hit.models?.name]
            .filter(Boolean)
            .join(" · ") || "Unnamed",
        sublabel:
          hit.kind === "kit"
            ? "kit"
            : hit.kind === "bulk"
              ? "bulk stock"
              : null,
        make: hit.models?.make ?? null,
        weight_kg: hit.models?.weight_kg ?? null,
        dimensions: hit.models?.dimensions ?? null,
        day_rate: hit.models?.day_rate ?? null,
        replacement_cost: hit.models?.replacement_cost ?? null,
        free: hit.kind === "bulk" ? (bulkFree.get(hit.id) ?? 0) : null,
        fixedQty: hit.kind !== "bulk",
        maxQty:
          hit.kind === "bulk" ? (bulkFree.get(hit.id) ?? 0) : undefined,
        clash: clashByCandidate.get(hit.id) ?? null,
      })),
    ...modelHits
      .filter((model) => (unitFree.get(model.id) ?? 0) > 0)
      .map((model) => ({
        key: `m:${model.id}`,
        model_id: model.id,
        label: model.name,
        sublabel: null,
        make: model.make,
        weight_kg: model.weight_kg,
        dimensions: model.dimensions,
        day_rate: model.day_rate,
        replacement_cost: model.replacement_cost,
        free: unitFree.get(model.id) ?? 0,
        fixedQty: false,
        maxQty: unitFree.get(model.id) ?? 0,
        clash: null,
      })),
  ];

  return (
    <>
      <section id="gear-list" className="card scroll-mt-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="card-title">
            Gear
            <span className="badge ml-2 bg-page text-muted">{lines.length}</span>
          </h2>
        </div>

        {lines.length === 0 ? (
          <EmptyState
            title="Nothing on the gear list yet"
            hint="Add gear from the catalog below."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b border-line">
                <tr>
                  <th className="th">Gear</th>
                  <th className="th">Make</th>
                  <th className="th">Qty</th>
                  <th className="th">Status</th>
                  <th className="th">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="row-divide">
                {visibleDisplayItems.map((item) => {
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
                    <tr
                      key={line.id}
                      className="align-middle transition-colors hover:bg-soft/70"
                    >
                      <td className="td font-medium text-ink">
                        {label}
                        {line.assets?.kind === "kit" && (
                          <span className="font-normal text-muted"> (kit)</span>
                        )}
                        {line.notes && (
                          <span className="mt-0.5 block text-xs font-normal text-muted">
                            {line.notes}
                          </span>
                        )}
                      </td>
                      <td className="td text-muted">{make ?? "—"}</td>
                      <td className="td">
                        <span className="badge bg-page font-mono text-muted">
                          ×{line.quantity}
                        </span>
                      </td>
                      <td className="td">
                        {hasStatus ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {isCount && (
                              <span
                                className={`badge ${
                                  short > 0
                                    ? "bg-warning-soft text-warning"
                                    : "bg-positive-soft text-positive"
                                }`}
                              >
                                {short > 0
                                  ? `short ${short} — sub-rent the rest`
                                  : `${free} free`}
                              </span>
                            )}
                            {scan && (
                              <span className="badge bg-page text-muted">
                                {scan}
                              </span>
                            )}
                            {line.subrent && (
                              <span className="badge bg-warning-soft text-warning">
                                sub-rented
                              </span>
                            )}
                            {line.subrent && line.suppliers?.name && (
                              <span className="badge bg-page text-muted">
                                from {line.suppliers.name}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td className="td">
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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

          {!project.load_in_date && !project.load_out_date && (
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
            kind={kindFilter}
            lineq={lineq}
          />

          <div className="mt-4">
            {serializedView ? (
              visibleBrowseItems.length === 0 ? (
                <EmptyState
                  title={
                    cat || cleanQ
                      ? "Nothing matches those filters"
                      : "No serialized items to add"
                  }
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead className="border-b border-line">
                      <tr>
                        <th className="th">Model</th>
                        <th className="th">Make</th>
                        <th className="th">Free</th>
                        <th className="th">
                          <span className="sr-only">Add</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="row-divide">
                      {visibleBrowseItems.map((item) =>
                        item.kind === "model" ? (
                          <tr
                            key={`m:${item.row.modelId}`}
                            className="transition-colors hover:bg-soft/70"
                          >
                            <td className="td font-medium text-ink">
                              {item.row.label}
                            </td>
                            <td className="td text-muted">{item.row.make ?? "—"}</td>
                            <td className="td">
                              <span
                                className={`badge ${
                                  item.row.available > 0
                                    ? "bg-page text-muted"
                                    : "bg-warning-soft text-warning"
                                }`}
                              >
                                {item.row.available}
                              </span>
                            </td>
                            <td className="td text-right whitespace-nowrap">
                              <LineForm
                                projectId={project.id}
                                hidden={{ serialized_model_id: item.row.modelId }}
                                label={item.row.label}
                                maxQty={item.row.available}
                                fixedQty={false}
                              />
                            </td>
                          </tr>
                        ) : (
                          <tr
                            key={`a:${item.asset.id}`}
                            className="transition-colors hover:bg-soft/70"
                          >
                            <td className="td font-medium text-ink">
                              {[
                                item.asset.asset_tag,
                                item.asset.name ?? item.asset.models?.name,
                              ]
                                .filter(Boolean)
                                .join(" · ") || "Unnamed"}
                            </td>
                            <td className="td text-muted">
                              {item.asset.models?.make ?? "—"}
                            </td>
                            <td className="td">—</td>
                            <td className="td text-right whitespace-nowrap">
                              <LineForm
                                projectId={project.id}
                                hidden={{ asset_id: item.asset.id }}
                                label={
                                  item.asset.name ??
                                  item.asset.models?.name ??
                                  "item"
                                }
                                fixedQty
                              />
                            </td>
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                </div>
              )
            ) : addRows.length === 0 ? (
              <EmptyState
                title={
                  cat || kindFilter || cleanQ
                    ? "Nothing matches those filters"
                    : "Browse or filter to add gear"
                }
              />
            ) : (
              <GearAddTable projectId={project.id} rows={addRows} />
            )}
          </div>

          <Pagination
            page={pageNumber}
            pages={pages}
            href={pageHref}
            scroll={false}
            className="mt-4 flex items-center justify-between gap-3"
          />
        </section>
      )}

      {isPM && !frozen && subrentInventory.length > 0 && (
        <section className="card">
          <h2 className="card-title mb-1">Add sub-rented gear</h2>
          <p className="muted mb-3 text-[13px]">
            Add overflow gear rented in from suppliers. You can add up to
            the quantity that was rented in — no more.
          </p>
          <SubrentAddForm projectId={project.id} items={subrentChoices} />
        </section>
      )}
    </>
  );
}
