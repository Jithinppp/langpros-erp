import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import ConfirmAction from "@/components/confirm-action";
import { formatWhen } from "@/lib/when";
import {
  techCheckoutAsset,
  techCheckinAsset,
  techCheckoutCase,
  techCheckinCase,
  confirmCountOut,
  confirmCountIn,
} from "../../actions";
import type { AssetStatus, Condition, ProjectStatus } from "@/lib/types";

const CONDITIONS: Condition[] = ["excellent", "good", "fair", "poor"];

type ProjectRow = {
  id: string;
  job_id: string;
  status: ProjectStatus;
  event_name: string | null;
  load_in_date: string | null;
  load_out_date: string | null;
  clients: { name: string | null } | null;
};

type ItemRow = {
  id: string;
  quantity: number;
  subrent: boolean;
  asset_id: string | null;
  model_id: string | null;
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
  checked_in_at: string | null;
};

type AssetHit = {
  id: string;
  asset_tag: string | null;
  name: string | null;
  kind: string;
  status: AssetStatus;
  models: { name: string | null } | null;
};

type CaseHit = {
  id: string;
  code: string;
  name: string;
  count: number;
};

function ConditionSelect() {
  return (
    <select
      name="condition"
      defaultValue="good"
      aria-label="Condition"
      className="input select capitalize w-28"
    >
      {CONDITIONS.map((condition) => (
        <option key={condition} value={condition}>
          {condition}
        </option>
      ))}
    </select>
  );
}

export default async function TechProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    error?: string;
    itemq?: string;
    caseq?: string;
  }>;
}) {
  const { id } = await params;
  const { error, itemq, caseq } = await searchParams;
  const supabase = await createServerClient();

  const { data: raw } = await supabase
    .from("projects")
    .select("id, job_id, status, event_name, load_in_date, load_out_date, clients(name)")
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

  const [{ data: itemsData }, { data: checkoutsData }] = await Promise.all([
    supabase
      .from("project_items")
      .select(
        "id, quantity, subrent, asset_id, model_id, assets(asset_tag, name, kind, models(name, make)), models(name, make)",
      )
      .eq("project_id", id)
      .order("created_at"),
    supabase
      .from("checkouts")
      .select("id, asset_id, unit_id, model_id, quantity, quantity_in, checked_in_at")
      .eq("project_id", id)
      .order("checked_out_at", { ascending: false })
      .limit(500),
  ]);
  const items = (itemsData ?? []) as unknown as ItemRow[];
  const checkouts = (checkoutsData ?? []) as unknown as CheckoutRow[];

  // The stickered gear is what scanning is for: serialized items and kits.
  const stickered = items.filter(
    (item) => item.assets && item.assets.kind !== "bulk",
  );
  const stickeredIds = stickered
    .map((item) => item.asset_id)
    .filter(Boolean) as string[];
  const scannedIds = new Set(
    checkouts.map((row) => row.asset_id).filter(Boolean) as string[],
  );
  const scannedOnList = stickeredIds.filter((assetId) =>
    scannedIds.has(assetId),
  ).length;

  // Count lines: bulk asset lines and model lines.
  const countLines = items.filter(
    (item) => (item.assets && item.assets.kind === "bulk") || item.model_id,
  );
  const confirmedCounts = countLines.filter((line) =>
    checkouts.some(
      (row) =>
        (row.model_id && row.model_id === line.model_id) ||
        (row.asset_id && row.asset_id === line.asset_id && row.quantity),
    ),
  ).length;

  const cleanItemQ = itemq?.trim().replace(/[,%()]/g, " ") || "";
  const cleanCaseQ = caseq?.trim().replace(/[,%()]/g, " ") || "";

  let itemHits: AssetHit[] = [];
  if (cleanItemQ) {
    const { data } = await supabase
      .from("assets")
      .select("id, asset_tag, name, kind, status, models(name)")
      .or(
        `asset_tag.ilike.%${cleanItemQ}%,name.ilike.%${cleanItemQ}%,serial_number.ilike.%${cleanItemQ}%`,
      )
      .limit(10);
    itemHits = (data ?? []) as unknown as AssetHit[];
  }

  const caseHits: CaseHit[] = [];
  if (cleanCaseQ) {
    const { data } = await supabase
      .from("unit_cases")
      .select("id, code, name")
      .or(`code.ilike.%${cleanCaseQ}%,name.ilike.%${cleanCaseQ}%`)
      .limit(10);
    for (const row of (data ?? []) as { id: string; code: string; name: string }[]) {
      const { count } = await supabase
        .from("numbered_units")
        .select("id", { head: true, count: "exact" })
        .eq("case_id", row.id)
        .is("deleted_at", null);
      caseHits.push({ ...row, count: count ?? 0 });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="page-title font-mono">{project.job_id}</h1>
            <p className="muted mt-1">
              {[project.clients?.name, project.event_name]
                .filter(Boolean)
                .join(" · ") || "—"}
              {" · "}
              {formatWhen(project.load_in_date) ?? "?"} → {formatWhen(project.load_out_date) ?? "?"}
            </p>
          </div>
          <span
            className={`badge ${
              assigned ? "bg-brand-soft text-brand" : "bg-page text-muted"
            }`}
          >
            {assigned ? "you're on it" : "view only"}
          </span>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <p className="muted text-sm">
        Scanned {scannedOnList} of {stickered.length} stickered{" "}
        {stickered.length === 1 ? "item" : "items"} · counts confirmed{" "}
        {confirmedCounts}/{countLines.length}
      </p>

      <section className="card">
        <h2 className="card-title mb-3">Gear list</h2>
        {stickered.length === 0 ? (
          <p className="muted">No individual items planned on this project.</p>
        ) : (
          <ul className="row-divide">
            {stickered.map((item) => {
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
                        {item.assets?.kind === "kit" ? " · kit" : ""}
                      </span>
                      {item.subrent && (
                        <span className="badge ml-2 bg-amber-50 text-amber-700">
                          subrent
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {open && (
                      <span className="badge bg-brand-soft text-brand">out</span>
                    )}
                    {back && (
                      <span className="badge bg-emerald-50 text-emerald-700">
                        back
                      </span>
                    )}

                    {/* A line can only move in one direction: an open
                        checkout is the only thing a check-in can close,
                        and nothing checks out twice — the RPC enforces it
                        even if this list is stale. */}
                    {assigned && !frozen && open && (
                      <form
                        action={techCheckinAsset}
                        className="flex items-center gap-2"
                      >
                        <input type="hidden" name="project_id" value={project.id} />
                        <input type="hidden" name="checkout_id" value={open.id} />
                        <ConditionSelect />
                        <button className="btn-primary shrink-0">Check in</button>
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
                        <ConditionSelect />
                        <button className="btn-primary shrink-0">Check out</button>
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {(assigned || cleanItemQ) && !frozen && (
        <section className="card">
          <h2 className="card-title mb-3">Scan items</h2>
          <form action={`/tech/projects/${project.id}`} className="flex gap-2">
            <input
              name="itemq"
              defaultValue={itemq ?? ""}
              placeholder="Scan or type a tag, name or serial"
              className="input"
            />
            <button className="btn-primary shrink-0">Search</button>
          </form>

          {cleanItemQ && (
            <div className="mt-3 space-y-2">
              {itemHits.length === 0 && (
                <p className="muted">Nothing matches “{cleanItemQ}”.</p>
              )}
              {itemHits.map((hit) => {
                const open = checkouts.find(
                  (row) => row.asset_id === hit.id && !row.checked_in_at,
                );
                return (
                  <div
                    key={hit.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-page px-3 py-2"
                  >
                    <div className="min-w-0 text-sm">
                      <span className="font-mono text-[13px] text-ink">
                        {hit.asset_tag ?? "—"}
                      </span>{" "}
                      <span className="text-muted">
                        {hit.name ?? hit.models?.name ?? ""}
                        {stickeredIds.includes(hit.id) ? "" : " · not on the list"}
                      </span>
                    </div>
                    {assigned &&
                      (open ? (
                        <form
                          action={techCheckinAsset}
                          className="flex items-center gap-2"
                        >
                          <input type="hidden" name="project_id" value={project.id} />
                          <input type="hidden" name="checkout_id" value={open.id} />
                          <ConditionSelect />
                          <button className="btn-primary shrink-0">Check in</button>
                        </form>
                      ) : (
                        <form
                          action={techCheckoutAsset}
                          className="flex items-center gap-2"
                        >
                          <input type="hidden" name="project_id" value={project.id} />
                          <input type="hidden" name="asset_id" value={hit.id} />
                          <ConditionSelect />
                          <button className="btn-primary shrink-0">Check out</button>
                        </form>
                      ))}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {(assigned || cleanCaseQ) && !frozen && (
        <section className="card">
          <h2 className="card-title mb-3">Scan flight cases</h2>
          <form action={`/tech/projects/${project.id}`} className="flex gap-2">
            <input
              name="caseq"
              defaultValue={caseq ?? ""}
              placeholder="Type or scan a case code (FLC-00001)"
              className="input"
            />
            <button className="btn-primary shrink-0">Search</button>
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
                            <button className="btn-primary">Check case out</button>
                          </form>
                          <ConfirmAction
                            action={techCheckinCase}
                            hidden={{ project_id: project.id, case_id: hit.id }}
                            trigger="Check case in"
                            triggerClassName="btn-outline-danger"
                            title={`Check ${hit.code} back in?`}
                            description={`Closes the open checkouts for the ${hit.count} units recorded in this case. Open the lid and count them first — a swapped unit simply stays out and stays visible.`}
                            confirmLabel="Check case in"
                          />
                        </>
                      ) : (
                        <span className="badge bg-page text-muted">empty</span>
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
        {countLines.length === 0 ? (
          <p className="muted">No count lines on this project.</p>
        ) : (
          <ul className="row-divide">
            {countLines.map((line) => {
              const openCount = checkouts.find(
                (row) =>
                  !row.checked_in_at &&
                  ((row.model_id && row.model_id === line.model_id) ||
                    (row.asset_id &&
                      row.asset_id === line.asset_id &&
                      row.quantity)),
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
                        <span className="badge ml-2 bg-amber-50 text-amber-700">
                          subrent
                        </span>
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

                  {assigned && !frozen && !openCount && (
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
                      <input
                        name="qty"
                        type="number"
                        min={1}
                        max={10000}
                        defaultValue={line.quantity}
                        required
                        aria-label="Quantity out"
                        className="input w-24"
                      />
                      <button className="btn-primary shrink-0">Confirm out</button>
                    </form>
                  )}
                  {assigned && !frozen && openCount && !openCount.checked_in_at && (
                    <form
                      action={confirmCountIn}
                      className="flex items-center gap-2"
                    >
                      <input type="hidden" name="project_id" value={project.id} />
                      <input type="hidden" name="checkout_id" value={openCount.id} />
                      <input
                        name="qty_in"
                        type="number"
                        min={1}
                        max={openCount.quantity ?? 1}
                        defaultValue={openCount.quantity ?? 1}
                        required
                        aria-label="Quantity back"
                        className="input w-24"
                      />
                      <button className="btn-primary shrink-0">Confirm in</button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card">
        <h2 className="card-title mb-3">Scan history</h2>
        {checkouts.length === 0 ? (
          <p className="muted">Nothing scanned yet.</p>
        ) : (
          <ul className="row-divide">
            {checkouts.slice(0, 25).map((row) => (
              <li key={row.id} className="flex items-center gap-2 py-2.5 text-sm">
                <span className="font-mono text-xs text-muted">
                  {row.asset_id ? "item" : row.unit_id ? "unit" : "count"}
                </span>
                <span className="text-muted">
                  {row.quantity ? `${row.quantity_in ?? ""}${row.checked_in_at ? " back" : " out"}`.trim() : row.checked_in_at ? "returned" : "out"}
                </span>
                <span className="ml-auto text-xs text-muted">
                  {row.checked_in_at ? "in" : "still out"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
