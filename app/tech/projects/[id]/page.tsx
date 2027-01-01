import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import ConfirmAction from "@/components/confirm-action";
import DetailGrid from "@/components/detail-grid";
import TechScanConsole from "@/components/tech-scan-console";
import GearProposalForm, {
  GearProposalWithdrawForm,
} from "@/components/gear-proposal-form";
import { getProfile } from "@/lib/auth";
import { getDisabledFeatures } from "@/lib/features.server";
import { isTech } from "@/lib/roles";
import { formatWhen } from "@/lib/when";
import type { ReactNode } from "react";
import {
  techCheckoutAsset,
  techCheckinAsset,
  techCheckoutCase,
  techCheckinCase,
  techCheckoutKit,
  techCheckinKit,
  confirmCountOut,
  confirmCountIn,
} from "../../actions";
import type { ProjectStatus } from "@/lib/types";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type ProjectRow = {
  id: string;
  job_id: string;
  status: ProjectStatus;
  event_name: string | null;
  event_start_date: string | null;
  event_end_date: string | null;
  load_in_date: string | null;
  load_out_date: string | null;
  venue: string | null;
  venue_id: string | null;
  hall_name: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  gmap_url: string | null;
  project_types: { name: string | null } | null;
  venues: { name: string | null; gmap_url: string | null } | null;
  clients: { name: string | null } | null;
};

type ItemRow = {
  id: string;
  quantity: number;
  subrent: boolean;
  asset_id: string | null;
  model_id: string | null;
  kit_id: string | null;
  suppliers: { name: string | null } | null;
  assets: {
    asset_tag: string | null;
    name: string | null;
    kind: string;
    models: { name: string | null; make: string | null } | null;
  } | null;
  models: { name: string | null; make: string | null } | null;
  kits: { id: string; code: string | null; name: string } | null;
};

type CheckoutRow = {
  id: string;
  asset_id: string | null;
  unit_id: string | null;
  model_id: string | null;
  quantity: number | null;
  quantity_in: number | null;
  checked_out_at: string | null;
  checked_in_at: string | null;
  notes: string | null;
  user_id: string | null;
  assets: {
    asset_tag: string | null;
    name: string | null;
    ownership: string | null;
    purchases: { suppliers: { name: string | null } | null } | null;
  } | null;
  models: { name: string | null } | null;
  numbered_units: { code: string | null } | null;
};

type CaseHit = {
  id: string;
  code: string;
  name: string;
  count: number;
};

type GearRequestRow = {
  id: string;
  quantity: number;
  notes: string | null;
  status: "pending" | "approved" | "rejected" | "withdrawn";
  created_at: string;
  reviewed_at: string | null;
  review_note: string | null;
  asset_id: string | null;
  model_id: string | null;
  case_id: string | null;
  kit_id: string | null;
  assets: { asset_tag: string | null; name: string | null; kind: string } | null;
  models: { name: string | null; make: string | null } | null;
  unit_cases: { code: string | null; name: string | null } | null;
  kits: { code: string | null; name: string | null } | null;
};

type ProposalResult = {
  key: string;
  kind: "asset" | "model" | "case" | "kit";
  id: string;
  label: string;
  detail: string;
  fixed: boolean;
};

const REQUEST_STATUS_CLASSES: Record<string, string> = {
  pending: "bg-info-soft text-info",
  approved: "bg-positive-soft text-positive",
  rejected: "bg-negative-soft text-negative",
  withdrawn: "bg-page text-muted",
};

export default async function TechProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ caseq?: string; scan?: string; gearq?: string }>;
}) {
  const { id } = await params;
  const { caseq, scan, gearq } = await searchParams;
  const supabase = await createServerClient();

  const { data: raw } = await supabase
    .from("projects")
    .select(
      "id, job_id, status, event_name, event_start_date, event_end_date, load_in_date, load_out_date, venue, venue_id, hall_name, address, city, notes, gmap_url, clients(name), project_types(name), venues(name, gmap_url)",
    )
    .eq("id", id)
    .single();
  if (!raw) notFound();
  const project = raw as unknown as ProjectRow;

  const { data: me } = await supabase.auth.getUser();
  const myId = me.user?.id ?? "";
  const { data: assignment } = await supabase
    .from("project_assignments")
    .select("user_id")
    .eq("project_id", id)
    .eq("user_id", myId)
    .maybeSingle();
  const assigned = Boolean(assignment);
  const frozen =
    project.status === "completed" || project.status === "cancelled";
  const profile = await getProfile();
  const isTechRole = isTech(profile?.role);
  const disabledFeatures =
    isTechRole && profile ? await getDisabledFeatures(profile.role) : [];
  const proposalsEnabled =
    isTechRole &&
    assigned &&
    !frozen &&
    !disabledFeatures.includes("gear_proposals");

  const [{ data: itemsData }, { data: checkoutsData }, { data: crewData }] =
    await Promise.all([      supabase
        .from("project_items")
        .select(
          "id, quantity, subrent, asset_id, model_id, kit_id, suppliers(name), assets(asset_tag, name, kind, models(name, make)), models(name, make), kits(id, code, name)",
        )
        .eq("project_id", id)
        .order("created_at"),
      fetchAllRows<CheckoutRow>((from, to) =>
        supabase
          .from("checkouts")
          .select(
            "id, asset_id, unit_id, model_id, quantity, quantity_in, checked_out_at, checked_in_at, notes, user_id, assets(asset_tag, name, ownership, purchases(suppliers(name))), models(name), numbered_units(code)",
          )
          .eq("project_id", id)
          .order("checked_out_at", { ascending: false })
          .order("id")
          .range(from, to),
      ),
      supabase.from("profiles").select("id, full_name"),
    ]);
  const items = (itemsData ?? []) as unknown as ItemRow[];
  const checkouts = checkoutsData;
  const names = new Map(
    ((crewData ?? []) as { id: string; full_name: string | null }[]).map(
      (row) => [row.id, row.full_name ?? "someone"],
    ),
  );

  // The stickered gear is what scanning is for: serialized items and kits.
  const stickered = items.filter(
    (item) => item.assets && item.assets.kind !== "bulk",
  );
  const openIds = new Set(
    checkouts
      .filter((row) => row.asset_id && !row.checked_in_at)
      .map((row) => row.asset_id) as string[],
  );
  const returnedIds = new Set(
    checkouts
      .filter((row) => row.asset_id && row.checked_in_at)
      .map((row) => row.asset_id) as string[],
  );
  const ownedStickered = stickered.filter(
    (item) => !item.subrent && !item.kit_id,
  );
  const subrentedStickered = stickered.filter((item) => item.subrent);
  const kitMap = new Map<
    string,
    {
      id: string;
      code: string | null;
      name: string;
      lines: ItemRow[];
      out: number;
      back: number;
    }
  >();
  for (const item of stickered) {
    if (!item.kit_id || item.subrent) continue;
    let group = kitMap.get(item.kit_id);
    if (!group) {
      group = {
        id: item.kit_id,
        code: item.kits?.code ?? null,
        name: item.kits?.name ?? "Kit",
        lines: [],
        out: 0,
        back: 0,
      };
      kitMap.set(item.kit_id, group);
    }
    group.lines.push(item);
  }
  const kitGroups = [...kitMap.values()].map((group) => {
    group.lines.sort((a, b) =>
      (a.assets?.asset_tag ?? "").localeCompare(b.assets?.asset_tag ?? ""),
    );
    const assetIds = group.lines
      .map((line) => line.asset_id)
      .filter(Boolean) as string[];
    return {
      ...group,
      out: assetIds.filter((assetId) => openIds.has(assetId)).length,
      back: assetIds.filter(
        (assetId) => returnedIds.has(assetId) && !openIds.has(assetId),
      ).length,
    };
  });
  const stickeredIds = stickered
    .map((item) => item.asset_id)
    .filter(Boolean) as string[];
  const scanKit =
    scan?.startsWith("kit:")
      ? kitGroups.find((group) => group.id === scan.slice(4)) ?? null
      : null;
  const scanItem =
    scan && !scanKit
      ? stickered.find((item) => item.asset_id === scan) ?? null
      : null;
  const scanModelName = scanItem?.assets
    ? [scanItem.assets.models?.make, scanItem.assets.models?.name]
        .filter(Boolean)
        .join(" ")
    : "";
  const expectedScan = scanKit?.code
    ? { code: scanKit.code, name: scanKit.name }
    : scanItem?.assets?.asset_tag
      ? {
          code: scanItem.assets.asset_tag,
          name:
            scanItem.assets.name ||
            scanModelName ||
            scanItem.assets.asset_tag,
        }
      : null;
  const outNow = stickeredIds.filter((assetId) => openIds.has(assetId)).length;

  // Count lines: bulk asset lines and model lines.
  const countLines = items.filter(
    (item) => (item.assets && item.assets.kind === "bulk") || item.model_id,
  );
  const ownedCountLines = countLines.filter((line) => !line.subrent);
  const subrentedCountLines = countLines.filter((line) => line.subrent);
  const confirmedCounts = countLines.filter((line) =>
    checkouts.some(
      (row) =>
        (row.model_id && row.model_id === line.model_id) ||
        (row.asset_id && row.asset_id === line.asset_id && row.quantity),
    ),
  ).length;

  const cleanCaseQ = caseq?.trim().replace(/[,%()]/g, " ") || "";

  const I = (d: string) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d={d} /></svg>
  );
  const rows: { label: string; value: string | null; icon?: ReactNode }[] = [
    { label: "Client", value: project.clients?.name ?? null, icon: I("M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z") },
    { label: "Type", value: project.project_types?.name ?? null, icon: I("M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01") },
    { label: "Event", value: project.event_name, icon: I("M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z") },
    {
      label: "Show times",
      value:
        project.event_start_date && project.event_end_date
          ? project.event_start_date.slice(0, 10) === project.event_end_date.slice(0, 10)
            ? formatWhen(project.event_start_date)
            : `${formatWhen(project.event_start_date)} → ${formatWhen(project.event_end_date)}`
          : formatWhen(project.event_start_date ?? project.event_end_date),
      icon: I("M12 6v6l4 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z"),
    },
    { label: "Load in", value: formatWhen(project.load_in_date), icon: I("M12 5v14M19 12l-7 7-7-7") },
    { label: "Load out", value: formatWhen(project.load_out_date), icon: I("M12 19V5M5 12l7-7 7 7") },
    {
      label: "Venue",
      value:
        [project.venues?.name, project.hall_name].filter(Boolean).join(" · ") ||
        project.venue,
      icon: I("M3 21h18M5 21V7l8-4v18M19 21V11l-6-4M9 9h1M9 13h1M9 17h1"),
    },
    {
      label: "Address",
      value: [project.address, project.city].filter(Boolean).join(", ") || null,
      icon: I("M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 10m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0"),
    },
    { label: "Notes", value: project.notes, icon: I("M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8") },
  ];

  const caseHits: CaseHit[] = [];
  if (cleanCaseQ) {
    const { data } = await supabase
      .from("unit_cases")
      .select("id, code, name")
      .is("deleted_at", null)
      .or(`code.ilike.%${cleanCaseQ}%,name.ilike.%${cleanCaseQ}%`)
      .limit(10);
    const rows = (data ?? []) as { id: string; code: string; name: string }[];
    const ids = rows.map((row) => row.id);
    const { data: units } = ids.length
      ? await supabase
          .from("numbered_units")
          .select("case_id")
          .in("case_id", ids)
          .is("deleted_at", null)
      : { data: [] as { case_id: string | null }[] };
    const counts = new Map<string, number>();
    for (const unit of (units ?? []) as { case_id: string | null }[]) {
      if (unit.case_id) {
        counts.set(unit.case_id, (counts.get(unit.case_id) ?? 0) + 1);
      }
    }
    for (const row of rows) {
      caseHits.push({ ...row, count: counts.get(row.id) ?? 0 });
    }
  }

  const cleanGearQ = gearq?.trim().replace(/[,%()]/g, " ") || "";
  let ownRequests: GearRequestRow[] = [];
  if (isTechRole && myId) {
    const { data: requestData } = await supabase
      .from("project_gear_requests")
      .select(
        "id, quantity, notes, status, created_at, reviewed_at, review_note, asset_id, model_id, case_id, kit_id, assets(asset_tag, name, kind), models(name, make), unit_cases(code, name), kits(code, name)",
      )
      .eq("project_id", id)
      .eq("requested_by", myId)
      .order("created_at", { ascending: false });
    ownRequests = (requestData ?? []) as unknown as GearRequestRow[];
  }

  let proposalResults: ProposalResult[] = [];
  if (proposalsEnabled && cleanGearQ) {
    const [assetHits, modelHits, caseHitsSearch, kitHits] = await Promise.all([
      supabase
        .from("assets")
        .select("id, asset_tag, name, kind, models(name, make)")
        .is("deleted_at", null)
        .or(
          `asset_tag.ilike.%${cleanGearQ}%,name.ilike.%${cleanGearQ}%`,
        )
        .order("asset_tag")
        .limit(8),
      supabase
        .from("models")
        .select("id, name, make")
        .is("deleted_at", null)
        .eq("is_numbered", true)
        .or(`name.ilike.%${cleanGearQ}%,make.ilike.%${cleanGearQ}%`)
        .order("name")
        .limit(8),
      supabase
        .from("unit_cases")
        .select("id, code, name")
        .is("deleted_at", null)
        .or(`code.ilike.%${cleanGearQ}%,name.ilike.%${cleanGearQ}%`)
        .order("code")
        .limit(8),
      supabase
        .from("kits")
        .select("id, code, name")
        .is("deleted_at", null)
        .or(`code.ilike.%${cleanGearQ}%,name.ilike.%${cleanGearQ}%`)
        .order("name")
        .limit(8),
    ]);
    proposalResults = [
      ...((assetHits.data ?? []) as unknown as {
        id: string;
        asset_tag: string | null;
        name: string | null;
        kind: string;
        models: { name: string | null; make: string | null } | null;
      }[]).map((hit) => ({
        key: `asset:${hit.id}`,
        kind: "asset" as const,
        id: hit.id,
        label:
          [hit.asset_tag, hit.name ?? hit.models?.name]
            .filter(Boolean)
            .join(" · ") || "Asset",
        detail: hit.kind === "bulk" ? "Bulk stock" : "Serialized asset",
        fixed: hit.kind !== "bulk",
      })),
      ...((modelHits.data ?? []) as {
        id: string;
        name: string;
        make: string | null;
      }[]).map((hit) => ({
        key: `model:${hit.id}`,
        kind: "model" as const,
        id: hit.id,
        label: [hit.make, hit.name].filter(Boolean).join(" ") || "Model",
        detail: "Numbered model count",
        fixed: false,
      })),
      ...((caseHitsSearch.data ?? []) as {
        id: string;
        code: string;
        name: string;
      }[]).map((hit) => ({
        key: `case:${hit.id}`,
        kind: "case" as const,
        id: hit.id,
        label: [hit.code, hit.name].filter(Boolean).join(" · "),
        detail: "Flight case",
        fixed: true,
      })),
      ...((kitHits.data ?? []) as {
        id: string;
        code: string | null;
        name: string;
      }[]).map((hit) => ({
        key: `kit:${hit.id}`,
        kind: "kit" as const,
        id: hit.id,
        label: [hit.code, hit.name].filter(Boolean).join(" · "),
        detail: "Kit",
        fixed: true,
      })),
    ];
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="page-title">
              {project.event_name ?? "Untitled project"}
            </h1>
            <p className="mt-1 font-mono text-[13px] text-muted">
              {project.job_id}
            </p>
            <p className="muted mt-1">
              {project.clients?.name ?? "—"}
              {" · "}
              {formatWhen(project.load_in_date) ?? "?"} →{" "}
              {formatWhen(project.load_out_date) ?? "?"}
            </p>
          </div>
          <Badge variant="secondary"
            className={`badge ${
              assigned ? "bg-info-soft text-info" : "bg-page text-muted"
            }`}
          >
            {assigned ? "you're on it" : "view only"}
          </Badge>
        </div>
      </div>

      <section className="card">
        <h2 className="card-title mb-3">Details</h2>
        <DetailGrid rows={rows} />
      </section>

      <p className="muted text-sm">
        {outNow} of {stickered.length}{" "}
        {stickered.length === 1 ? "item" : "items"} out · counts confirmed{" "}
        {confirmedCounts}/{countLines.length}
      </p>

      {/* The scan gun's one motion: an open checkout on this project checks
          the item back in, otherwise the plan is the only door out. */}
      {assigned && !frozen && (
        <TechScanConsole
          key={expectedScan?.code ?? "all"}
          projectId={project.id}
          expected={expectedScan}
        />
      )}

      {isTechRole && assigned && (
        <section id="propose-gear" className="card scroll-mt-4 space-y-4">
          <div>
            <h2 className="card-title">Propose gear</h2>
            <p className="muted mt-1 text-sm">
              Request gear for this project. A project manager approves or
              rejects each request.
            </p>
          </div>

          {proposalsEnabled ? (
            <>
              <form
                action={`/tech/projects/${project.id}`}
                className="flex gap-2"
              >
                <Input
                  name="gearq"
                  defaultValue={gearq ?? ""}
                  placeholder="Search asset, numbered model, kit or case"
                  aria-label="Search gear to request"
                  className="input"
                />
                <Button variant="secondary" className="shrink-0">
                  Search
                </Button>
              </form>
              {cleanGearQ ? (
                <div className="space-y-2">
                  {proposalResults.length === 0 ? (
                    <p className="muted text-sm">No matching gear found.</p>
                  ) : (
                    proposalResults.map((result) => (
                      <div
                        key={result.key}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-page px-3 py-2"
                      >
                        <div className="min-w-0 text-sm">
                          <p className="font-medium text-ink">
                            {result.label}
                          </p>
                          <p className="text-xs text-muted">
                            {result.detail}
                          </p>
                        </div>
                        <GearProposalForm
                          projectId={project.id}
                          kind={result.kind}
                          targetId={result.id}
                          fixedQuantity={result.fixed}
                        />
                      </div>
                    ))
                  )}
                </div>
              ) : null}
            </>
          ) : (
            <p className="rounded-lg border border-line bg-page px-3 py-2 text-sm text-muted">
              Gear proposals are turned off for technicians.
            </p>
          )}

          {ownRequests.length > 0 ? (
            <div>
              <h3 className="section-label mb-1">My requests</h3>
              <ul className="row-divide">
                {ownRequests.map((request) => {
                  const kind = request.asset_id
                    ? ("asset" as const)
                    : request.model_id
                      ? ("model" as const)
                      : request.case_id
                        ? ("case" as const)
                        : ("kit" as const);
                  const targetId =
                    request.asset_id ??
                    request.model_id ??
                    request.case_id ??
                    request.kit_id ??
                    "";
                  const label = request.assets
                    ? [request.assets.asset_tag, request.assets.name]
                        .filter(Boolean)
                        .join(" · ")
                    : request.models
                      ? [request.models.make, request.models.name]
                          .filter(Boolean)
                          .join(" ")
                      : request.unit_cases
                        ? [request.unit_cases.code, request.unit_cases.name]
                            .filter(Boolean)
                            .join(" · ")
                        : request.kits
                          ? [request.kits.code, request.kits.name]
                              .filter(Boolean)
                              .join(" · ")
                          : "Gear item";
                  const fixed =
                    kind === "case" ||
                    kind === "kit" ||
                    (kind === "asset" && request.assets?.kind !== "bulk");
                  return (
                    <li key={request.id} className="py-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink">
                            {label}
                            {request.quantity > 1
                              ? ` × ${request.quantity}`
                              : ""}
                          </p>
                          {request.notes && (
                            <p className="mt-0.5 text-xs text-muted">
                              {request.notes}
                            </p>
                          )}
                          <p className="mt-0.5 text-xs text-muted">
                            Requested {formatWhen(request.created_at) ?? "—"}
                            {request.review_note
                              ? ` · ${request.review_note}`
                              : ""}
                          </p>
                        </div>
                        <Badge
                          variant="secondary"
                          className={`badge capitalize ${
                            REQUEST_STATUS_CLASSES[request.status] ??
                            "bg-page text-muted"
                          }`}
                        >
                          {request.status}
                        </Badge>
                      </div>
                      {request.status === "pending" && proposalsEnabled && (
                        <details className="mt-2">
                          <summary className="cursor-pointer text-xs text-muted">
                            Edit request
                          </summary>
                          <div className="mt-2 flex flex-wrap items-start gap-2">
                            <GearProposalForm
                              projectId={project.id}
                              kind={kind}
                              targetId={targetId}
                              requestId={request.id}
                              fixedQuantity={fixed}
                              defaultQuantity={request.quantity}
                              defaultNotes={request.notes ?? ""}
                              submitLabel="Save request"
                            />
                            <GearProposalWithdrawForm
                              projectId={project.id}
                              requestId={request.id}
                            />
                          </div>
                        </details>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </section>
      )}

      <section className="card">
        <h2 className="card-title mb-3">Gear list</h2>
        {kitGroups.length === 0 && ownedStickered.length === 0 ? (
          <p className="muted">No individual items planned on this project.</p>
        ) : (
          <ul className="row-divide">
            {kitGroups.map((kit) => {
              const allReturned =
                kit.lines.length > 0 &&
                kit.out === 0 &&
                kit.lines.every(
                  (line) =>
                    line.asset_id != null && returnedIds.has(line.asset_id),
                );
              return (
                <li key={`kit:${kit.id}`} className="py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {assigned && !frozen && !allReturned && kit.code ? (
                      <Link
                        href={`/tech/projects/${project.id}?scan=kit:${kit.id}`}
                        aria-label={`Scan kit ${kit.name}`}
                        className="block min-w-0 rounded-md py-1 pr-2 hover:bg-soft"
                      >
                        <p className="text-sm text-ink">
                          <span className="font-mono text-[13px] font-medium text-brand">
                            {kit.code}
                          </span>
                          <span className="text-muted"> {kit.name}</span>
                          <Badge variant="secondary" className="badge ml-2 bg-page text-muted">
                            kit
                          </Badge>
                        </p>
                      </Link>
                    ) : (
                      <div className="min-w-0">
                        <p className="text-sm text-ink">
                          <span className="font-mono text-[13px] font-medium text-brand">
                            {kit.code ?? "—"}
                          </span>
                          <span className="text-muted"> {kit.name}</span>
                          <Badge variant="secondary" className="badge ml-2 bg-page text-muted">
                            kit
                          </Badge>
                        </p>
                      </div>
                    )}
                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                      {kit.out > 0 && (
                        <Badge variant="secondary" className="badge bg-info-soft text-info">
                          {kit.out} of {kit.lines.length} out
                        </Badge>
                      )}
                      {kit.back > 0 && (
                        <Badge variant="secondary" className="badge bg-positive-soft text-positive">
                          {kit.back} back
                        </Badge>
                      )}
                      <span className="text-xs text-muted">
                        {kit.lines.length}{" "}
                        {kit.lines.length === 1 ? "asset" : "assets"}
                      </span>
                      {assigned && !frozen && !allReturned && kit.out > 0 && (
                        <ConfirmAction
                          action={techCheckinKit}
                          hidden={{ project_id: project.id, kit_id: kit.id }}
                          triggerLabel={`Check in ${kit.name}`}
                          trigger="Check in"
                          triggerClassName="btn-ghost"
                          danger={false}
                          title={`Check ${kit.name} back in?`}
                          description={`Closes the open checkouts for the ${kit.out} of ${kit.lines.length} assets out in this kit.`}
                          confirmLabel="Check in"
                          pendingLabel="Checking in…"
                        />
                      )}
                      {assigned && !frozen && !allReturned && kit.out === 0 && (
                        <ConfirmAction
                          action={techCheckoutKit}
                          hidden={{ project_id: project.id, kit_id: kit.id }}
                          triggerLabel={`Check out ${kit.name}`}
                          trigger="Check out"
                          triggerClassName="btn-ghost"
                          danger={false}
                          title={`Check out ${kit.name}?`}
                          description={`Checks out the planned assets in this kit (${kit.lines.length - kit.back} ${kit.lines.length - kit.back === 1 ? "asset" : "assets"}).`}
                          confirmLabel="Check out"
                          pendingLabel="Checking out…"
                        />
                      )}
                    </div>
                  </div>
                  <details className="mt-1">
                    <summary className="cursor-pointer select-none text-xs text-muted">
                      View assets
                    </summary>
                    <ul className="mt-1 space-y-1 pl-3">
                      {kit.lines.map((line) => {
                        const open = openIds.has(line.asset_id ?? "");
                        const back =
                          !open && returnedIds.has(line.asset_id ?? "");
                        return (
                          <li
                            key={line.id}
                            className="flex items-center justify-between gap-2 text-xs text-ink"
                          >
                            <span className="min-w-0 truncate">
                              <span className="font-mono text-brand">
                                {line.assets?.asset_tag ?? "—"}
                              </span>{" "}
                              {line.assets?.name ?? ""}
                            </span>
                            <span className="shrink-0 text-muted">
                              {open ? "out" : back ? "back" : "planned"}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                </li>
              );
            })}
            {ownedStickered.map((item) => {
              const open = checkouts.find(
                (row) =>
                  row.asset_id === item.asset_id && !row.checked_in_at,
              );
              const back =
                !open &&
                checkouts.some(
                  (row) =>
                    row.asset_id === item.asset_id && row.checked_in_at,
                );
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                >
                  {assigned && !frozen && !back && item.asset_id ? (
                    <Link
                      href={`/tech/projects/${project.id}?scan=${item.asset_id}`}
                      aria-label={`Scan ${item.assets?.asset_tag ?? "item"}`}
                      className="block min-w-0 rounded-md py-1 pr-2 hover:bg-soft"
                    >
                      <p className="text-sm text-ink">
                        <span className="font-mono text-[13px] font-medium text-brand">
                          {item.assets?.asset_tag ?? "—"}
                        </span>
                        <span className="text-muted"> {item.assets?.name ?? ""}</span>
                      </p>
                    </Link>
                  ) : (
                    <div className="min-w-0">
                      <p className="text-sm text-ink">
                        <span className="font-mono text-[13px] font-medium text-brand">
                          {item.assets?.asset_tag ?? "—"}
                        </span>
                        <span className="text-muted"> {item.assets?.name ?? ""}</span>
                        {item.subrent && (
                          <Badge variant="secondary" className="badge ml-2 bg-warning-soft text-warning">
                            subrent
                          </Badge>
                        )}
                        {item.subrent && item.suppliers?.name && (
                          <Badge variant="secondary" className="badge ml-2 bg-page text-muted">
                            {item.suppliers.name}
                          </Badge>
                        )}
                      </p>
                    </div>
                  )}

                  <div className="flex shrink-0 items-center gap-2">
                    {open && (
                      <Badge variant="secondary" className="badge bg-info-soft text-info">out</Badge>
                    )}
                    {back && (
                      <Badge variant="secondary" className="badge bg-positive-soft text-positive">
                        back
                      </Badge>
                    )}

                    {assigned && !frozen && open && (
                      <ConfirmAction
                        action={techCheckinAsset}
                        hidden={{ project_id: project.id, checkout_id: open.id }}
                        triggerLabel={`Check in ${item.assets?.asset_tag ?? "item"}`}
                        trigger="Check in"
                        triggerClassName="btn-ghost"
                        danger={false}
                        title={`Check in ${item.assets?.asset_tag ?? item.assets?.name ?? "item"}?`}
                        description="Closes this open checkout and returns the asset to inventory."
                        confirmLabel="Check in"
                        pendingLabel="Checking in…"
                      />
                    )}
                    {assigned && !frozen && !open && !back && (
                      <ConfirmAction
                        action={techCheckoutAsset}
                        hidden={{
                          project_id: project.id,
                          asset_id: item.asset_id ?? "",
                        }}
                        triggerLabel={`Check out ${item.assets?.asset_tag ?? "item"}`}
                        trigger="Check out"
                        triggerClassName="btn-ghost"
                        danger={false}
                        title={`Check out ${item.assets?.asset_tag ?? item.assets?.name ?? "item"}?`}
                        description="Marks this asset checked out on the project."
                        confirmLabel="Check out"
                        pendingLabel="Checking out…"
                      >
                        <label>
                          <span className="label">Note (optional)</span>
                          <Input
                            name="notes"
                            maxLength={200}
                            placeholder="Note (optional)"
                            aria-label="Note"
                            className="input"
                          />
                        </label>
                      </ConfirmAction>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {subrentedStickered.length > 0 && (
        <section className="card">
          <h2 className="card-title mb-3">Subrented gear</h2>
          <ul className="row-divide">
            {subrentedStickered.map((item) => {
              const open = checkouts.find(
                (row) =>
                  row.asset_id === item.asset_id && !row.checked_in_at,
              );
              const back =
                !open &&
                checkouts.some(
                  (row) =>
                    row.asset_id === item.asset_id && row.checked_in_at,
                );
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                >
                  {assigned && !frozen && !back && item.asset_id ? (
                    <Link
                      href={`/tech/projects/${project.id}?scan=${item.asset_id}`}
                      aria-label={`Scan ${item.assets?.asset_tag ?? "item"}`}
                      className="block min-w-0 rounded-md py-1 pr-2 hover:bg-soft"
                    >
                      <p className="text-sm text-ink">
                        <span className="font-mono text-[13px] font-medium text-brand">
                          {item.assets?.asset_tag ?? "—"}
                        </span>
                        <span className="text-muted"> {item.assets?.name ?? ""}</span>
                      </p>
                    </Link>
                  ) : (
                    <div className="min-w-0">
                      <p className="text-sm text-ink">
                        <span className="font-mono text-[13px] font-medium text-brand">
                          {item.assets?.asset_tag ?? "—"}
                        </span>
                        <span className="text-muted"> {item.assets?.name ?? ""}</span>
                        {item.suppliers?.name && (
                          <Badge variant="secondary" className="badge ml-2 bg-page text-muted">
                            {item.suppliers.name}
                          </Badge>
                        )}
                      </p>
                    </div>
                  )}

                  <div className="flex shrink-0 items-center gap-2">
                    {open && (
                      <Badge variant="secondary" className="badge bg-info-soft text-info">out</Badge>
                    )}
                    {back && (
                      <Badge variant="secondary" className="badge bg-positive-soft text-positive">
                        back
                      </Badge>
                    )}

                    {assigned && !frozen && open && (
                      <ConfirmAction
                        action={techCheckinAsset}
                        hidden={{ project_id: project.id, checkout_id: open.id }}
                        triggerLabel={`Check in ${item.assets?.asset_tag ?? "item"}`}
                        trigger="Check in"
                        triggerClassName="btn-ghost"
                        danger={false}
                        title={`Check in ${item.assets?.asset_tag ?? item.assets?.name ?? "item"}?`}
                        description="Closes this open checkout and returns the asset to inventory."
                        confirmLabel="Check in"
                        pendingLabel="Checking in…"
                      />
                    )}
                    {assigned && !frozen && !open && !back && (
                      <ConfirmAction
                        action={techCheckoutAsset}
                        hidden={{
                          project_id: project.id,
                          asset_id: item.asset_id ?? "",
                        }}
                        triggerLabel={`Check out ${item.assets?.asset_tag ?? "item"}`}
                        trigger="Check out"
                        triggerClassName="btn-ghost"
                        danger={false}
                        title={`Check out ${item.assets?.asset_tag ?? item.assets?.name ?? "item"}?`}
                        description="Marks this asset checked out on the project."
                        confirmLabel="Check out"
                        pendingLabel="Checking out…"
                      >
                        <label>
                          <span className="label">Note (optional)</span>
                          <Input
                            name="notes"
                            maxLength={200}
                            placeholder="Note (optional)"
                            aria-label="Note"
                            className="input"
                          />
                        </label>
                      </ConfirmAction>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
      </section>
      )}

      {(assigned || cleanCaseQ) && !frozen && (
        <section className="card">
          <h2 className="card-title mb-3">Scan flight cases</h2>
          <form action={`/tech/projects/${project.id}`} className="flex gap-2">
            <Input
              name="caseq"
              defaultValue={caseq ?? ""}
              placeholder="Type or scan a case code (FLC-00001)"
              aria-label="Case code"
              className="input"
            />
            <Button variant="secondary" className="shrink-0">Search</Button>
          </form>

          {cleanCaseQ && (
            <div className="mt-3 space-y-2">
              {caseHits.length === 0 && (
                <p className="muted">No case matches “{cleanCaseQ}”.</p>
              )}
              {caseHits.map((hit) => {
                return (
                  <div
                    key={hit.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-page px-3 py-2"
                  >
                    <div className="min-w-0 text-sm">
                      <span className="font-mono text-[13px] text-ink">
                        {hit.code}
                      </span>{" "}
                      <span className="text-muted">
                        {hit.name} · {hit.count}{" "}
                        {hit.count === 1 ? "unit" : "units"}
                      </span>
                    </div>
                    {assigned &&
                      (hit.count > 0 ? (
                        <>
                          <ConfirmAction
                            action={techCheckoutCase}
                            hidden={{ project_id: project.id, case_id: hit.id }}
                            triggerLabel={`Check case ${hit.code} out`}
                            trigger="Check case out"
                            triggerClassName="btn-ghost"
                            danger={false}
                            title={`Check ${hit.code} out?`}
                            description={`Checks out the planned units recorded in this case (${hit.count} ${hit.count === 1 ? "unit" : "units"}).`}
                            confirmLabel="Check case out"
                            pendingLabel="Checking out…"
                          />
                          <ConfirmAction
                            action={techCheckinCase}
                            hidden={{ project_id: project.id, case_id: hit.id }}
                            triggerLabel="Check case in"
                            trigger="Check case in"
                            triggerClassName="btn-ghost"
                            danger={false}
                            title={`Check ${hit.code} back in?`}
                            description={`Closes the open checkouts for the ${hit.count} units recorded in this case. Open the lid and count them first — a swapped unit simply stays out and stays visible.`}
                            confirmLabel="Check case in"
                            pendingLabel="Checking in…"
                          />
                        </>
                      ) : (
                        <Badge variant="secondary" className="badge bg-page text-muted">empty</Badge>
                      ))}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      <section className="card">
        <h2 className="card-title mb-3">Counts</h2>
        {ownedCountLines.length === 0 ? (
          <p className="muted">No count lines on this project.</p>
        ) : (
          <ul className="row-divide">
            {ownedCountLines.map((line) => {
              const openCount = checkouts.find(
                (row) =>
                  !row.checked_in_at &&
                  ((row.model_id && row.model_id === line.model_id) ||
                    (row.asset_id &&
                      row.asset_id === line.asset_id &&
                      row.quantity)),
              );
              // Has this line ever been checked out (and returned)? If so,
              // it's a completed one-shot leg and cannot be re-opened.
              const everCheckedOut = checkouts.some(
                (row) =>
                  (row.model_id && row.model_id === line.model_id) ||
                  (row.asset_id &&
                    row.asset_id === line.asset_id &&
                    row.quantity),
              );
              return (
                <li
                  key={line.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm text-ink">
                      {line.assets
                        ? [line.assets.asset_tag, line.assets.name]
                            .filter(Boolean)
                            .join(" · ")
                        : [line.models?.make, line.models?.name]
                            .filter(Boolean)
                            .join(" ")}
                      {line.subrent && (
                        <Badge variant="secondary" className="badge ml-2 bg-warning-soft text-warning">
                          subrent
                        </Badge>
                      )}
                      {line.subrent && line.suppliers?.name && (
                        <Badge variant="secondary" className="badge ml-2 bg-page text-muted">
                          {line.suppliers.name}
                        </Badge>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {openCount
                        ? openCount.checked_in_at
                          ? `returned${openCount.quantity_in != null ? ` ${openCount.quantity_in}` : ""} of ${openCount.quantity}`
                          : `${openCount.quantity} out`
                        : `planned ${line.quantity}`}
                    </p>
                  </div>

                  {checkouts.some(
                    (row) =>
                      row.checked_in_at &&
                      ((row.model_id && row.model_id === line.model_id) ||
                        (row.asset_id &&
                          row.asset_id === line.asset_id &&
                          row.quantity)),
                  ) && (
                    <Badge variant="secondary" className="badge bg-positive-soft text-positive">returned</Badge>
                  )}
                  {assigned && !frozen && !openCount && !everCheckedOut && (
                    <ConfirmAction
                      action={confirmCountOut}
                      hidden={{
                        project_id: project.id,
                        ...(line.model_id ? { model_id: line.model_id } : {}),
                        ...(line.asset_id ? { asset_id: line.asset_id } : {}),
                      }}
                      triggerLabel="Confirm count out"
                      trigger="Confirm out"
                      triggerClassName="btn-ghost"
                      danger={false}
                      title="Confirm count out"
                      description="Record how many units are going out on this project."
                      confirmLabel="Confirm out"
                      pendingLabel="Checking out…"
                    >
                      <label>
                        <span className="label">Quantity out</span>
                        <Input
                          name="qty"
                          type="number"
                          min={1}
                          max={10000}
                          defaultValue={line.quantity}
                          placeholder="e.g. 1"
                          required
                          aria-label="Quantity out"
                          className="input"
                        />
                      </label>
                    </ConfirmAction>
                  )}
                  {assigned && !frozen && openCount && !openCount.checked_in_at && (
                    <ConfirmAction
                      action={confirmCountIn}
                      hidden={{ project_id: project.id, checkout_id: openCount.id }}
                      triggerLabel="Confirm count in"
                      trigger="Confirm in"
                      triggerClassName="btn-ghost"
                      danger={false}
                      title="Confirm count in"
                      description={`Record how many of the ${openCount.quantity ?? 1} out units came back.`}
                      confirmLabel="Confirm in"
                      pendingLabel="Checking in…"
                    >
                      <label>
                        <span className="label">Quantity back</span>
                        <Input
                          name="qty_in"
                          type="number"
                          min={1}
                          max={openCount.quantity ?? 1}
                          defaultValue={openCount.quantity ?? 1}
                          placeholder="e.g. 1"
                          required
                          aria-label="Quantity back"
                          className="input"
                        />
                      </label>
                    </ConfirmAction>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {subrentedCountLines.length > 0 && (
      
            <section className="card">
              <h2 className="card-title mb-3">Subrented counts</h2>
              {subrentedCountLines.length === 0 ? (
                <p className="muted">No count lines on this project.</p>
              ) : (
                <ul className="row-divide">
                  {subrentedCountLines.map((line) => {
                    const openCount = checkouts.find(
                      (row) =>
                        !row.checked_in_at &&
                        ((row.model_id && row.model_id === line.model_id) ||
                          (row.asset_id &&
                            row.asset_id === line.asset_id &&
                            row.quantity)),
                    );
                    const everCheckedOut = checkouts.some(
                      (row) =>
                        (row.model_id && row.model_id === line.model_id) ||
                        (row.asset_id &&
                          row.asset_id === line.asset_id &&
                          row.quantity),
                    );
                    return (
                      <li
                        key={line.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-sm text-ink">
                            {line.assets
                              ? [line.assets.asset_tag, line.assets.name]
                                  .filter(Boolean)
                                  .join(" · ")
                              : [line.models?.make, line.models?.name]
                                  .filter(Boolean)
                                  .join(" ")}
                            {line.subrent && (
                              <Badge variant="secondary" className="badge ml-2 bg-warning-soft text-warning">
                                subrent
                              </Badge>
                            )}
                            {line.subrent && line.suppliers?.name && (
                              <Badge variant="secondary" className="badge ml-2 bg-page text-muted">
                                {line.suppliers.name}
                              </Badge>
                            )}
                            {checkouts.some(
                              (row) =>
                                row.checked_in_at &&
                                ((row.model_id && row.model_id === line.model_id) ||
                                  (row.asset_id &&
                                    row.asset_id === line.asset_id &&
                                    row.quantity)),
                            ) && (
                              <Badge variant="secondary" className="badge ml-2 bg-positive-soft text-positive">
                                back
                              </Badge>
                            )}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            {openCount
                              ? openCount.checked_in_at
                                ? `returned${openCount.quantity_in != null ? ` ${openCount.quantity_in}` : ""} of ${openCount.quantity}`
                                : `${openCount.quantity} out`
                              : `planned ${line.quantity}`}
                          </p>
                        </div>
      
                        {checkouts.some(
                     (row) =>
                       row.checked_in_at &&
                       ((row.model_id && row.model_id === line.model_id) ||
                         (row.asset_id &&
                           row.asset_id === line.asset_id &&
                           row.quantity)),
                   ) && (
                     <Badge variant="secondary" className="badge bg-positive-soft text-positive">returned</Badge>
                   )}
                   {assigned && !frozen && !openCount && !everCheckedOut && (
                          <ConfirmAction
                            action={confirmCountOut}
                            hidden={{
                              project_id: project.id,
                              ...(line.model_id
                                ? { model_id: line.model_id }
                                : {}),
                              ...(line.asset_id
                                ? { asset_id: line.asset_id }
                                : {}),
                            }}
                            triggerLabel="Confirm count out"
                            trigger="Confirm out"
                            triggerClassName="btn-ghost"
                            danger={false}
                            title="Confirm count out"
                            description="Record how many units are going out on this project."
                            confirmLabel="Confirm out"
                            pendingLabel="Checking out…"
                          >
                            <label>
                              <span className="label">Quantity out</span>
                              <Input
                                name="qty"
                                type="number"
                                min={1}
                                max={10000}
                                defaultValue={line.quantity}
                                placeholder="e.g. 1"
                                required
                                aria-label="Quantity out"
                                className="input"
                              />
                            </label>
                          </ConfirmAction>
                        )}
                        {assigned && !frozen && openCount && !openCount.checked_in_at && (
                          <ConfirmAction
                            action={confirmCountIn}
                            hidden={{ project_id: project.id, checkout_id: openCount.id }}
                            triggerLabel="Confirm count in"
                            trigger="Confirm in"
                            triggerClassName="btn-ghost"
                            danger={false}
                            title="Confirm count in"
                            description={`Record how many of the ${openCount.quantity ?? 1} out units came back.`}
                            confirmLabel="Confirm in"
                            pendingLabel="Checking in…"
                          >
                            <label>
                              <span className="label">Quantity back</span>
                              <Input
                                name="qty_in"
                                type="number"
                                min={1}
                                max={openCount.quantity ?? 1}
                                defaultValue={openCount.quantity ?? 1}
                                placeholder="e.g. 1"
                                required
                                aria-label="Quantity back"
                                className="input"
                              />
                            </label>
                          </ConfirmAction>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
      )}

      <section className="card">
        <h2 className="card-title mb-3">Gear history</h2>
        {checkouts.length === 0 ? (
          <p className="muted">Nothing has moved on this project yet.</p>
        ) : (
          <ul className="row-divide">
            {checkouts.slice(0, 25).map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="text-ink">
                    {row.assets ? (
                      <Link
                        href={`/tech/assets/${row.asset_id}`}
                        className="font-mono text-[13px] font-medium text-brand hover:underline"
                      >
                        {row.assets.asset_tag ?? "—"}
                      </Link>
                    ) : row.numbered_units ? (
                      <span className="font-mono text-[13px] font-medium text-ink">
                        {row.numbered_units.code}
                      </span>
                    ) : (
                      <span className="text-ink">
                        {row.models?.name ?? "Count"}{" "}
                        {row.quantity_in != null
                          ? `${row.quantity_in} of ${row.quantity}`
                          : `${row.quantity} out`}
                      </span>
                    )}
                    <span className="text-muted">
                      {row.assets ? ` ${row.assets.name ?? ""}` : ""}
                    </span>
                    {row.assets?.ownership === "subrental" && (
                      <Badge variant="secondary" className="badge ml-2 bg-warning-soft text-warning">
                        subrent
                        {row.assets.purchases?.suppliers?.name
                          ? ` · ${row.assets.purchases.suppliers.name}`
                          : ""}
                      </Badge>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {names.get(row.user_id ?? "") ?? "someone"} · out{" "}
                    {formatWhen(row.checked_out_at) ?? "—"}
                    {row.notes ? ` · ${row.notes}` : ""}
                  </p>
                </div>
                {row.checked_in_at ? (
                  <Badge variant="secondary" className="badge bg-positive-soft text-positive">
                    in {formatWhen(row.checked_in_at)}
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="badge bg-info-soft text-info">still out</Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
