import { createServerClient } from "@/lib/supabase/server";
import ConfirmAction from "@/components/confirm-action";
import { addProjectLine, removeProjectLine } from "../../actions";
import { windowsOverlap } from "@/lib/schedule";
import type { ProjectStatus } from "@/lib/types";

type LineRow = {
  id: string;
  quantity: number;
  subrent: boolean;
  notes: string | null;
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

type AssetHit = {
  id: string;
  asset_tag: string | null;
  name: string | null;
  kind: string;
  parent_kit_id: string | null;
  quantity: number;
  models: { name: string | null; make: string | null } | null;
};

type ModelHit = {
  id: string;
  name: string;
  make: string | null;
};

const active = (status: ProjectStatus) =>
  status !== "completed" && status !== "cancelled";

function LineForm({
  projectId,
  lineq,
  hidden,
  children,
}: {
  projectId: string;
  lineq: string;
  hidden: Record<string, string>;
  children: React.ReactNode;
}) {
  return (
    <form action={addProjectLine} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="project_id" value={projectId} />
      {/* Carried back on rejection so the picker keeps its search. */}
      <input type="hidden" name="lineq" value={lineq} />
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children}
      <input
        name="quantity"
        type="number"
        min={1}
        max={10000}
        defaultValue={1}
        required
        aria-label="Quantity"
        className="input w-20"
      />
      <label className="flex items-center gap-1.5 text-xs text-muted">
        <input type="checkbox" name="subrent" className="accent-brand" />
        subrent
      </label>
      <button className="btn-primary shrink-0">Add</button>
    </form>
  );
}

export default async function GearSection({
  project,
  isPM,
  lineq,
}: {
  project: {
    id: string;
    status: ProjectStatus;
    load_in_date: string | null;
    load_out_date: string | null;
  };
  isPM: boolean;
  lineq?: string;
}) {
  const supabase = await createServerClient();
  const cleanQ = lineq?.trim().replace(/[,%()]/g, " ") || "";
  const frozen = !active(project.status);

  const { data: items } = await supabase
    .from("project_items")
    .select(
      "id, quantity, subrent, notes, asset_id, model_id, assets(asset_tag, name, kind, models(name, make)), models(name, make)",
    )
    .eq("project_id", project.id)
    .order("created_at");
  const lines = (items ?? []) as unknown as LineRow[];

  // Scan reality against the plan: open/closed checkout rows per line.
  const { data: checkoutData } = await supabase
    .from("checkouts")
    .select("asset_id, unit_id, model_id, quantity, quantity_in, checked_in_at")
    .eq("project_id", project.id)
    .order("checked_out_at", { ascending: false })
    .limit(1000);
  const checkouts = (checkoutData ?? []) as {
    asset_id: string | null;
    unit_id: string | null;
    model_id: string | null;
    quantity: number | null;
    quantity_in: number | null;
    checked_in_at: string | null;
  }[];

  const scanBadge = (line: LineRow): string | null => {
    if (line.assets && line.assets.kind !== "bulk") {
      // Newest first and open rows win: an out→in→out cycle must read "out".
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

  let assetHits: AssetHit[] = [];
  let modelHits: ModelHit[] = [];
  const clashByCandidate = new Map<string, string>();
  const freeUnits = new Map<string, number>();

  if (isPM && !frozen && cleanQ) {
    const [{ data: assets }, { data: models }] = await Promise.all([
      supabase
        .from("assets")
        .select("id, asset_tag, name, kind, parent_kit_id, quantity, models(name, make)")
        .or(
          `asset_tag.ilike.%${cleanQ}%,name.ilike.%${cleanQ}%,serial_number.ilike.%${cleanQ}%`,
        )
        .limit(10),
      supabase
        .from("models")
        .select("id, name, make")
        .or(`name.ilike.%${cleanQ}%,make.ilike.%${cleanQ}%`)
        .limit(10),
    ]);
    assetHits = (assets ?? []) as unknown as AssetHit[];
    modelHits = (models ?? []) as unknown as ModelHit[];

    // Which candidate assets are already booked on an overlapping job?
    // Kits clash through their children as well as themselves.
    const kitCandidates = assetHits.filter((hit) => hit.kind === "kit");
    const childToKit = new Map<string, string>();
    if (kitCandidates.length > 0) {
      const { data: children } = await supabase
        .from("assets")
        .select("id, parent_kit_id")
        .in(
          "parent_kit_id",
          kitCandidates.map((kit) => kit.id),
        );
      for (const child of children ?? []) {
        childToKit.set(child.id, child.parent_kit_id!);
      }
    }

    const clashIds = [
      ...new Set([
        ...assetHits.flatMap((hit) =>
          [hit.id, hit.parent_kit_id].filter(Boolean) as string[],
        ),
        ...[...childToKit.keys()],
      ]),
    ];
    const bookedById = new Map<string, string>();
    if (clashIds.length > 0) {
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
    }
    for (const hit of assetHits) {
      let job = bookedById.get(hit.id) ?? null;
      if (!job && hit.parent_kit_id) {
        job = bookedById.get(hit.parent_kit_id) ?? null;
      }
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

    // How many units of each candidate model are free on this window?
    for (const model of modelHits) {
      const [{ count: own }, { data: committed }] = await Promise.all([
        supabase
          .from("numbered_units")
          .select("id", { head: true, count: "exact" })
          .eq("model_id", model.id)
          .is("deleted_at", null),
        supabase
          .from("project_items")
          .select("quantity, projects(status, load_in_date, load_out_date)")
          .neq("project_id", project.id)
          .eq("subrent", false)
          .eq("model_id", model.id),
      ]);
      const used = ((committed ?? []) as {
        quantity: number;
        projects: {
          status: ProjectStatus;
          load_in_date: string | null;
          load_out_date: string | null;
        } | null;
      }[]).filter(
        (row) =>
          row.projects &&
          active(row.projects.status) &&
          windowsOverlap(
            project.load_in_date,
            project.load_out_date,
            row.projects.load_in_date,
            row.projects.load_out_date,
          ),
      );
      freeUnits.set(model.id, Math.max(0, (own ?? 0) - used.reduce((s, r) => s + r.quantity, 0)));
    }
  }

  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="card-title">
          Gear
          <span className="badge ml-2 bg-page text-muted">{lines.length}</span>
        </h2>
      </div>

      {lines.length === 0 ? (
        <p className="muted">Nothing on the gear list yet.</p>
      ) : (
        <ul className="row-divide">
          {lines.map((line) => (
            <li
              key={line.id}
              className="flex flex-wrap items-center justify-between gap-3 py-2.5"
            >
              <div className="min-w-0">
                <p className="text-sm text-ink">
                  {line.assets
                    ? [
                        line.assets.asset_tag,
                        line.assets.name ?? line.assets.models?.name,
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : [
                        line.models?.make,
                        line.models?.name,
                      ]
                        .filter(Boolean)
                        .join(" ")}
                  {line.assets?.kind === "kit" && " (kit)"}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {line.assets?.models?.make} ·{" "}
                  {line.assets?.kind === "bulk" ? "bulk" : line.assets?.kind} ·
                  qty {line.quantity}
                  {line.notes ? ` · ${line.notes}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {scanBadge(line) && (
                  <span className="badge bg-page text-muted">
                    {scanBadge(line)}
                  </span>
                )}
                {line.subrent && (
                  <span className="badge bg-amber-50 text-amber-700">
                    subrent
                  </span>
                )}
                {isPM && !frozen && (
                  <ConfirmAction
                    action={removeProjectLine}
                    hidden={{ id: line.id, project_id: project.id }}
                    trigger="Remove"
                    triggerClassName="btn-small"
                    title="Remove this gear line?"
                    description="The line comes off the gear list. Scans already recorded stay in the project's history."
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {isPM && !frozen && (
        <div className="form-section mt-5">
          <form
            action={`/pm/projects/${project.id}`}
            className="flex items-center gap-2"
          >
            <input
              name="lineq"
              defaultValue={lineq ?? ""}
              placeholder="Search gear to add — tag, name, serial, model"
              className="input"
            />
            <button className="btn-ghost shrink-0">Search</button>
          </form>

          {cleanQ && (
            <div className="mt-3 space-y-2">
              {assetHits.length === 0 && modelHits.length === 0 && (
                <p className="muted">Nothing matches “{cleanQ}”.</p>
              )}

              {assetHits.map((hit) => {
                const clash = clashByCandidate.get(hit.id) ?? null;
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
                        {hit.kind === "kit" ? " (kit)" : ""}
                        {hit.kind === "bulk" ? ` · ${hit.quantity} in stock` : ""}
                      </span>
                    </div>
                    {clash ? (
                      <span className="badge bg-red-50 text-red-700">
                        On {clash}
                      </span>
                    ) : (
                      <LineForm
                        projectId={project.id}
                        lineq={cleanQ}
                        hidden={{ asset_id: hit.id }}
                      >
                        <span className="text-xs text-muted">
                          {hit.kind === "bulk" ? "qty from stock" : "1 unit"}
                        </span>
                      </LineForm>
                    )}
                  </div>
                );
              })}

              {modelHits.map((model) => {
                const free = freeUnits.get(model.id) ?? 0;
                return (
                  <div
                    key={model.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-page px-3 py-2"
                  >
                    <div className="min-w-0 text-sm">
                      <span className="text-ink">
                        {[model.make, model.name].filter(Boolean).join(" ")}
                      </span>{" "}
                      <span className="text-xs text-muted">
                        {free} units free on these dates
                      </span>
                    </div>
                    <LineForm
                      projectId={project.id}
                      lineq={cleanQ}
                      hidden={{ model_id: model.id }}
                    >
                      <span className="text-xs text-muted">unit count</span>
                    </LineForm>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
