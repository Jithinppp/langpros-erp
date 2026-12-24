import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import ConfirmAction from "@/components/confirm-action";
import DetailGrid from "@/components/detail-grid";
import { formatWhen } from "@/lib/when";
import type { ReactNode } from "react";
import {
  techScanAsset,
  techCheckoutAsset,
  techCheckinAsset,
  techCheckoutCase,
  techCheckinCase,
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
  suppliers: { name: string | null } | null;
  assets: {
    asset_tag: string | null;
    name: string | null;
    kind: string;
    models: { name: string | null; make: string | null } | null;
  } | null;
  models: { name: string | null; make: string | null } | null;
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

export default async function TechProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ caseq?: string }>;
}) {
  const { id } = await params;
  const { caseq } = await searchParams;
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

  const [{ data: itemsData }, { data: checkoutsData }, { data: crewData }] =
    await Promise.all([      supabase
        .from("project_items")
        .select(
          "id, quantity, subrent, asset_id, model_id, suppliers(name), assets(asset_tag, name, kind, models(name, make)), models(name, make)",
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
  const ownedStickered = stickered.filter((item) => !item.subrent);
  const subrentedStickered = stickered.filter((item) => item.subrent);
  const stickeredIds = stickered
    .map((item) => item.asset_id)
    .filter(Boolean) as string[];
  const openIds = new Set(
    checkouts
      .filter((row) => row.asset_id && !row.checked_in_at)
      .map((row) => row.asset_id) as string[],
  );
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
        <form action={techScanAsset} className="flex gap-2">
          <input type="hidden" name="project_id" value={project.id} />
          <Input
            name="tag"
            autoComplete="off"
            placeholder="Scan or type an item tag"
            aria-label="Scan an item tag"
            className="input"
          />
          <Button className="shrink-0">Scan</Button>
        </form>
      )}

      <section className="card">
        <h2 className="card-title mb-3">Gear list</h2>
        {ownedStickered.length === 0 ? (
          <p className="muted">No individual items planned on this project.</p>
        ) : (
          <ul className="row-divide">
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
                  <div className="min-w-0">
                    <p className="text-sm text-ink">
                      <Link
                        href={`/tech/assets/${item.asset_id}`}
                        className="font-mono text-[13px] font-medium text-brand hover:underline"
                      >
                        {item.assets?.asset_tag ?? "—"}
                      </Link>
                      <span className="text-muted">
                        {" "}
                        {item.assets?.name ?? ""}
                      </span>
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

                  <div className="flex shrink-0 items-center gap-2">
                    {open && (
                      <Badge variant="secondary" className="badge bg-info-soft text-info">out</Badge>
                    )}
                    {back && (
                      <Badge variant="secondary" className="badge bg-positive-soft text-positive">
                        back
                      </Badge>
                    )}

                    {/* A line can only move in one direction: an open
                        checkout is the only thing a check-in can close,
                        and nothing checks out twice — the RPC refuses it
                        even when two techs race the same item. */}
                    {assigned && !frozen && open && (
                      <form
                        action={techCheckinAsset}
                        className="flex items-center gap-2"
                      >
                        <input type="hidden" name="project_id" value={project.id} />
                        <input type="hidden" name="checkout_id" value={open.id} />
                        <Button variant="secondary" className="shrink-0">Check in</Button>
                      </form>
                    )}
                    {assigned && !frozen && !open && !back && (
                      <form
                        action={techCheckoutAsset}
                        className="flex items-center gap-2"
                      >
                        <input type="hidden" name="project_id" value={project.id} />
                        <input
                          type="hidden"
                          name="asset_id"
                          value={item.asset_id ?? ""}
                        />
                        <Input
                          name="notes"
                          maxLength={200}
                          placeholder="Note (optional)"
                          aria-label="Note"
                          className="input w-40"
                        />
                        <Button variant="secondary" className="shrink-0">Check out</Button>
                      </form>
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
                  <div className="min-w-0">
                    <p className="text-sm text-ink">
                      <Link
                        href={`/tech/assets/${item.asset_id}`}
                        className="font-mono text-[13px] font-medium text-brand hover:underline"
                      >
                        {item.assets?.asset_tag ?? "—"}
                      </Link>
                      <span className="text-muted">
                        {" "}
                        {item.assets?.name ?? ""}
                      </span>
                      {item.suppliers?.name && (
                        <Badge variant="secondary" className="badge ml-2 bg-page text-muted">
                          {item.suppliers.name}
                        </Badge>
                      )}
                    </p>
                  </div>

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
                      <form
                        action={techCheckinAsset}
                        className="flex items-center gap-2"
                      >
                        <input type="hidden" name="project_id" value={project.id} />
                        <input type="hidden" name="checkout_id" value={open.id} />
                        <Button className="shrink-0">Check in</Button>
                      </form>
                    )}
                    {assigned && !frozen && !open && !back && (
                      <form
                        action={techCheckoutAsset}
                        className="flex items-center gap-2"
                      >
                        <input type="hidden" name="project_id" value={project.id} />
                        <input
                          type="hidden"
                          name="asset_id"
                          value={item.asset_id ?? ""}
                        />
                        <Input
                          name="notes"
                          maxLength={200}
                          placeholder="Note (optional)"
                          aria-label="Note"
                          className="input w-40"
                        />
                        <Button className="shrink-0">Check out</Button>
                      </form>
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
                          <form action={techCheckoutCase} className="inline">
                            <input type="hidden" name="project_id" value={project.id} />
                            <input type="hidden" name="case_id" value={hit.id} />
                            <Button variant="secondary">Check case out</Button>
                          </form>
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
                    <Badge variant="secondary" className="badge bg-positive-soft text-positive">back</Badge>
                  )}
                  {assigned && !frozen && !openCount && !everCheckedOut && (
                    <form
                      action={confirmCountOut}
                      className="flex items-center gap-2"
                    >
                      <input type="hidden" name="project_id" value={project.id} />
                      {line.model_id && (
                        <input type="hidden" name="model_id" value={line.model_id} />
                      )}
                      {line.asset_id && (
                        <input type="hidden" name="asset_id" value={line.asset_id} />
                      )}
                      <Input
                        name="qty"
                        type="number"
                        min={1}
                        max={10000}
                        defaultValue={line.quantity}
                        placeholder="e.g. 1"
                        required
                        aria-label="Quantity out"
                        className="input w-24"
                      />
                      <Button variant="secondary" className="shrink-0">Confirm out</Button>
                    </form>
                  )}
                  {assigned && !frozen && openCount && !openCount.checked_in_at && (
                    <form
                      action={confirmCountIn}
                      className="flex items-center gap-2"
                    >
                      <input type="hidden" name="project_id" value={project.id} />
                      <input type="hidden" name="checkout_id" value={openCount.id} />
                      <Input
                        name="qty_in"
                        type="number"
                        min={1}
                        max={openCount.quantity ?? 1}
                        defaultValue={openCount.quantity ?? 1}
                        placeholder="e.g. 1"
                        required
                        aria-label="Quantity back"
                        className="input w-24"
                      />
                      <Button variant="secondary" className="shrink-0">Confirm in</Button>
                    </form>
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
                     <Badge variant="secondary" className="badge bg-positive-soft text-positive">back</Badge>
                   )}
                   {assigned && !frozen && !openCount && !everCheckedOut && (
                          <form
                            action={confirmCountOut}
                            className="flex items-center gap-2"
                          >
                            <input type="hidden" name="project_id" value={project.id} />
                            {line.model_id && (
                              <input type="hidden" name="model_id" value={line.model_id} />
                            )}
                            {line.asset_id && (
                              <input type="hidden" name="asset_id" value={line.asset_id} />
                            )}
                            <Input
                              name="qty"
                              type="number"
                              min={1}
                              max={10000}
                              defaultValue={line.quantity}
                              placeholder="e.g. 1"
                              required
                              aria-label="Quantity out"
                              className="input w-24"
                            />
                            <Button className="shrink-0">Confirm out</Button>
                          </form>
                        )}
                        {assigned && !frozen && openCount && !openCount.checked_in_at && (
                          <form
                            action={confirmCountIn}
                            className="flex items-center gap-2"
                          >
                            <input type="hidden" name="project_id" value={project.id} />
                            <input type="hidden" name="checkout_id" value={openCount.id} />
                            <Input
                              name="qty_in"
                              type="number"
                              min={1}
                              max={openCount.quantity ?? 1}
                              defaultValue={openCount.quantity ?? 1}
                              placeholder="e.g. 1"
                              required
                              aria-label="Quantity back"
                              className="input w-24"
                            />
                            <Button className="shrink-0">Confirm in</Button>
                          </form>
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
