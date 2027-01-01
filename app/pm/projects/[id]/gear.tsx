import Link from "next/link";
import { Suspense } from "react";
import EmptyState from "@/components/empty-state";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import LineEditor from "@/components/line-editor";
import GearFilters from "@/components/gear-filters";
import { areaHref, type Area } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import GearRemoveButton from "@/components/gear-remove-button";
import Pagination from "@/components/pagination";
import GearLineGroup from "@/components/gear-line-group";
import NumberedModelGroup from "@/components/numbered-model-group";
import KitProjectGroup from "@/components/kit-project-group";
import GearBulkRemove from "@/components/gear-bulk-remove";
import GearSelectAll from "@/components/gear-select-all";
import TechGearRequestsPanel, {
  type TechRequestItem,
} from "@/components/gear-request-review";
import { groupGearLines } from "@/lib/serialized-grouping";
import { holdWindow } from "@/lib/schedule";
import { formatWhen } from "@/lib/when";
import {
  claimedQuantity,
  projectFree,
} from "@/lib/availability";
import { loadClaimsForWindow } from "@/lib/queries/project-availability";
import { loadCaseUnits } from "@/lib/queries/project-cases";
import { summarizeCaseUnits } from "@/lib/project-cases";
import type { ProjectStatus } from "@/lib/types";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import OptimisticRow from "@/components/optimistic-row";
import AddGearBrowser from "./add-gear-browser";

export type LineRow = {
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

type CheckoutRow = {
  asset_id: string | null;
  unit_id: string | null;
  model_id: string | null;
  quantity: number | null;
  quantity_in: number | null;
  checked_in_at: string | null;
};

const active = (status: ProjectStatus) =>
  status !== "completed" && status !== "cancelled";

type GearRequestQueryRow = {
  id: string;
  quantity: number;
  notes: string | null;
  created_at: string;
  requested_by: string;
  asset_id: string | null;
  model_id: string | null;
  serialized_model_id: string | null;
  case_id: string | null;
  kit_id: string | null;
  subrent: boolean;
  supplier_id: string | null;
  assets: {
    asset_tag: string | null;
    name: string | null;
    kind: string;
    model_id: string | null;
    models: { name: string | null; make: string | null } | null;
  } | null;
  models: { name: string | null; make: string | null } | null;
  unit_cases: { code: string | null; name: string | null } | null;
  kits: { code: string | null; name: string | null } | null;
};

async function loadPendingRequestItems(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  projectId: string,
  area: Area,
): Promise<TechRequestItem[]> {
  const { data: requestData } = await supabase
    .from("project_gear_requests")
    .select(
      "id, quantity, notes, created_at, requested_by, asset_id, model_id, serialized_model_id, case_id, kit_id, subrent, supplier_id, assets(asset_tag, name, kind, model_id, models(name, make)), models!project_gear_requests_model_id_fkey(name, make), unit_cases(code, name), kits(code, name)",
    )
    .eq("project_id", projectId)
    .eq("status", "pending")
    .order("created_at", { ascending: true });
  const pendingRequests = (requestData ?? []) as unknown as GearRequestQueryRow[];
  if (pendingRequests.length === 0) return [];

  const requesterIds = [
    ...new Set(pendingRequests.map((request) => request.requested_by)),
  ];
  const modelIds = [
    ...new Set(
      pendingRequests
        .map((request) => request.serialized_model_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const supplierIds = [
    ...new Set(
      pendingRequests
        .map((request) => request.supplier_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const [{ data: people }, { data: models }, { data: suppliers }] =
    await Promise.all([
      supabase.from("profiles").select("id, full_name").in("id", requesterIds),
      modelIds.length > 0
        ? supabase.from("models").select("id, name, make").in("id", modelIds)
        : Promise.resolve({ data: [] as unknown[] }),
      supplierIds.length > 0
        ? supabase.from("suppliers").select("id, name").in("id", supplierIds)
        : Promise.resolve({ data: [] as unknown[] }),
    ]);
  const requesterNames = new Map<string, string>();
  for (const person of (people ?? []) as {
    id: string;
    full_name: string | null;
  }[]) {
    if (person.full_name) requesterNames.set(person.id, person.full_name);
  }
  const modelNames = new Map<string, string>();
  for (const model of (models ?? []) as {
    id: string;
    name: string | null;
    make: string | null;
  }[]) {
    modelNames.set(
      model.id,
      [model.make, model.name].filter(Boolean).join(" ") || "Serialized model",
    );
  }
  const supplierNames = new Map<string, string>();
  for (const supplier of (suppliers ?? []) as {
    id: string;
    name: string | null;
  }[]) {
    if (supplier.name) supplierNames.set(supplier.id, supplier.name);
  }

  return pendingRequests.map((request) => {
    const label = request.assets
      ? [request.assets.asset_tag, request.assets.name]
          .filter(Boolean)
          .join(" · ")
      : request.serialized_model_id
        ? modelNames.get(request.serialized_model_id) ?? "Serialized model"
        : request.models
          ? [
              request.subrent
                ? supplierNames.get(request.supplier_id ?? "")
                : null,
              request.models.make,
              request.models.name,
            ]
              .filter(Boolean)
              .join(" · ")
          : request.unit_cases
            ? [request.unit_cases.code, request.unit_cases.name]
                .filter(Boolean)
                .join(" · ")
            : request.kits
              ? [request.kits.code, request.kits.name]
                  .filter(Boolean)
                  .join(" · ")
              : "Gear item";
    const assetModelName = request.assets?.models
      ? [request.assets.models.make, request.assets.models.name]
          .filter(Boolean)
          .join(" ")
      : null;
    const rowModelName = request.models
      ? [request.models.make, request.models.name].filter(Boolean).join(" ")
      : null;
    let modelKey: string | null = null;
    let modelLabel: string | null = null;
    if (request.serialized_model_id) {
      modelKey = `model:${request.serialized_model_id}`;
      modelLabel =
        modelNames.get(request.serialized_model_id) ??
        rowModelName ??
        "Serialized model";
    } else if (request.model_id) {
      if (request.subrent) {
        const supplier = request.supplier_id
          ? supplierNames.get(request.supplier_id) ?? null
          : null;
        modelKey = `subrent:${request.model_id}|${request.supplier_id ?? ""}`;
        modelLabel = [rowModelName, supplier].filter(Boolean).join(" · ") || "Sub-rented model";
      } else {
        modelKey = `model:${request.model_id}`;
        modelLabel = rowModelName ?? "Model";
      }
    } else if (request.asset_id && request.assets?.model_id) {
      modelKey = `model:${request.assets.model_id}`;
      modelLabel = assetModelName ?? "Model";
    }
    let itemHref: string | null = null;
    let itemLabel: string | null = null;
    if (request.asset_id) {
      itemHref = areaHref(`/pm/assets/${request.asset_id}`, area);
      itemLabel = "View asset";
    } else if (request.kit_id && area === "pm-inv") {
      itemHref = `/pm-inv/kits/${request.kit_id}`;
      itemLabel = "View kit";
    } else if (request.case_id && area === "pm-inv") {
      itemHref = `/pm-inv/cases/${request.case_id}`;
      itemLabel = "View case";
    }
    return {
      id: request.id,
      label: label || "Gear item",
      quantity: request.quantity,
      notes: request.notes,
      requester: requesterNames.get(request.requested_by) ?? "a technician",
      createdAt: formatWhen(request.created_at) ?? "—",
      modelKey,
      modelLabel,
      itemHref,
      itemLabel,
    };
  });
}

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
  tab,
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
  tab?: string;
}) {
  const supabase = await createServerClient();
  const area = await areaBase();
  const frozen = !active(project.status);

  const gearTabs = (
    active: "gear" | "requests",
    requestCount: number,
  ) =>
    isPM && !frozen ? (
      <div
        className="flex flex-wrap items-center gap-2"
        role="tablist"
        aria-label="Project gear"
      >
        <Link
          href={areaHref(`/pm/projects/${project.id}`, area)}
          role="tab"
          aria-selected={active === "gear"}
          scroll={false}
          className={active === "gear" ? "pill-active" : "pill"}
        >
          Gear list
        </Link>
        <Link
          href={areaHref(`/pm/projects/${project.id}?tab=requests`, area)}
          role="tab"
          aria-selected={active === "requests"}
          scroll={false}
          className={active === "requests" ? "pill-active" : "pill"}
        >
          Tech gear request
          {requestCount > 0 ? ` (${requestCount})` : ""}
        </Link>
      </div>
    ) : null;

  // The requests tab only needs the pending queue: skip the gear list,
  // availability claims and Add gear browser loads so it opens quickly.
  if (isPM && !frozen && tab === "requests") {
    const requestItems = await loadPendingRequestItems(supabase, project.id, area);
    return (
      <>
        {gearTabs("requests", requestItems.length)}
        {requestItems.length > 0 ? (
          <TechGearRequestsPanel
            projectId={project.id}
            requests={requestItems}
          />
        ) : (
          <section className="card">
            <p className="muted">No pending tech gear requests.</p>
          </section>
        )}
      </>
    );
  }

  const [
    { data: items },
    { data: checkoutData },
    { data: categories },
    { count: pendingRequestCount },
  ] =
    await Promise.all([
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
      isPM
        ? supabase
            .from("project_gear_requests")
            .select("id", { head: true, count: "exact" })
            .eq("project_id", project.id)
            .eq("status", "pending")
        : Promise.resolve({ count: 0, error: null }),
    ]);
  const lines = (items ?? []) as unknown as LineRow[];
  const checkouts = checkoutData;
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

  // What this project already holds, so the gear-list claims scope covers
  // exactly the project's own lines. The Add gear browser (add-gear-browser)
  // builds its own, wider scope for the browsed candidates.
  const onProjectAssetIds = new Set<string>();
  const onProjectCaseIds = new Set<string>();
  const ownModelQty = new Map<string, number>();
  for (const line of lines) {
    if (line.subrent) continue;
    if (line.case_id) onProjectCaseIds.add(line.case_id);
    if (line.asset_id) {
      onProjectAssetIds.add(line.asset_id);
    } else if (line.model_id) {
      ownModelQty.set(
        line.model_id,
        (ownModelQty.get(line.model_id) ?? 0) + line.quantity,
      );
    }
  }

  // Every other job's hold on the gear-list stock: the project's own lines
  // feed the "free" and "short" badges.
  const holdWin = holdWindow(project);
  const assetIds = new Set(onProjectAssetIds);
  const modelIds = new Set([
    ...ownModelQty.keys(),
    ...caseModelSummary.map((row) => row.modelId),
  ]);
  const caseIds = new Set(onProjectCaseIds);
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
  const assetClaims = (id: string) => claims.byAsset.get(id) ?? [];
  const modelClaims = (id: string) => claims.byModel.get(id) ?? [];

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

  // The gear list paginates 10 lines and the browse rows 15, separately.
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

  // Jump back to the top of the gear list so page 2 opens where the list is,
  // not down at the Add gear card. The browse pagers ride along so moving
  // gear-list pages never resets the Add gear tables.
  const lineHref = (n: number) => {
    const params = new URLSearchParams();
    if (cat) params.set("cat", cat);
    if (lineq) params.set("lineq", lineq);
    for (const [key, raw] of [
      ["page", page],
      ["kpage", kpage],
      ["bpage", bpage],
      ["npage", npage],
    ] as const) {
      const value = Number.parseInt(raw ?? "1", 10);
      if (Number.isFinite(value) && value > 1) params.set(key, String(value));
    }
    if (n > 1) params.set("lpage", String(n));
    return `${areaHref(
      `/pm/projects/${project.id}${params.size ? `?${params}` : ""}`,
      area,
    )}#gear-list`;
  };

  return (
    <>
      {gearTabs("gear", pendingRequestCount ?? 0)}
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
                        line.assets.name ?? line.assets?.models?.name,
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
                    <OptimisticRow key={line.id} ids={[line.id]}>
                      <TableRow className="align-middle transition-colors hover:bg-row-hover">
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
                    </OptimisticRow>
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

          {/* The warehouse browser is the slow tail; the gear list above
              paints and revalidates first while this streams in. */}
          <Suspense
            fallback={
              <div className="mt-4 rounded-[var(--radius-popover)] bg-soft/50 p-4 sm:p-5">
                <p className="muted text-sm">Loading gear browser…</p>
              </div>
            }
          >
            <AddGearBrowser
              project={project}
              area={area}
              isPM={isPM}
              cat={cat}
              lineq={lineq}
              lines={lines}
              categories={categories ?? []}
              ownCaseUnits={ownCaseUnits}
              page={page}
              kpage={kpage}
              bpage={bpage}
              npage={npage}
              lpage={lpage}
            />
          </Suspense>
        </section>
      )}
    </>
  );
}
