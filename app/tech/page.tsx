import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import StatusBadge from "@/components/status-badge";
import { formatWhen } from "@/lib/when";
import { checkoutAsset, checkinAsset } from "./actions";
import type { AssetStatus, Condition } from "@/lib/types";

const CONDITIONS: Condition[] = ["excellent", "good", "fair", "poor"];

type AssetHit = {
  id: string;
  asset_tag: string | null;
  name: string | null;
  kind: string;
  status: AssetStatus;
  models: { name: string | null } | null;
  locations: { name: string | null } | null;
};

type OpenCheckout = {
  id: string;
  checked_out_at: string | null;
  notes: string | null;
  assets: {
    id: string;
    asset_tag: string | null;
    name: string | null;
    models: { name: string | null } | null;
  } | null;
};

function ConditionSelect() {
  return (
    <select
      name="condition"
      defaultValue="good"
      aria-label="Condition"
      className="input select capitalize w-32"
    >
      {CONDITIONS.map((condition) => (
        <option key={condition} value={condition}>
          {condition}
        </option>
      ))}
    </select>
  );
}

export default async function TechPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; error?: string }>;
}) {
  const { q, error } = await searchParams;
  const supabase = await createServerClient();
  const cleanQ = q?.trim().replace(/[,%()]/g, " ") || "";

  // Active projects first: scan against one of these.
  const { data: me } = await supabase.auth.getUser();
  const myId = me.user?.id ?? "";
  const [{ data: activeProjects }, { data: myAssignments }] = await Promise.all([
    supabase
      .from("projects")
      .select("id, job_id, status, event_name, load_in_date, load_out_date, clients(name)")
      .not("status", "in", '("completed","cancelled")')
      .order("load_in_date", { ascending: true, nullsFirst: false })
      .limit(25),
    supabase
      .from("project_assignments")
      .select("project_id")
      .eq("user_id", myId),
  ]);
  const assignedIds = new Set((myAssignments ?? []).map((row) => row.project_id));

  const [{ data: openData }, results] = await Promise.all([
    supabase
      .from("checkouts")
      .select(
        "id, checked_out_at, notes, assets(id, asset_tag, name, models(name))",
      )
      // Personal loans only: project rows live on the project console.
      .is("project_id", null)
      .is("checked_in_at", null)
      .order("checked_out_at", { ascending: false })
      .limit(25),
    cleanQ
      ? supabase
          .from("assets")
          .select(
            "id, asset_tag, name, kind, status, models(name), locations(name)",
          )
          .or(
            `asset_tag.ilike.%${cleanQ}%,name.ilike.%${cleanQ}%,serial_number.ilike.%${cleanQ}%`,
          )
          .limit(10)
      : Promise.resolve({ data: null }),
  ]);

  const hits = (results.data ?? []) as unknown as AssetHit[];
  const open = (openData ?? []) as unknown as OpenCheckout[];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Tech</p>
        <h1 className="page-title mt-1">Check in / out</h1>
        <p className="muted mt-1">
          Pick a project to scan against, or check something out to yourself.
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="card">
        <h2 className="card-title mb-3">Active projects</h2>
        {(activeProjects ?? []).length === 0 ? (
          <p className="muted">No active projects right now.</p>
        ) : (
          <ul className="row-divide">
            {(activeProjects ?? []).map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <Link
                    href={`/tech/projects/${row.id}`}
                    className="font-mono text-[13px] font-medium text-brand"
                  >
                    {row.job_id}
                  </Link>
                  <span className="ml-2 text-sm text-ink">
                    {[row.clients?.name, row.event_name]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </span>
                  <p className="mt-0.5 text-xs text-muted">
                    {formatWhen(row.load_in_date) ?? "?"} →{" "}
                    {formatWhen(row.load_out_date) ?? "?"} ·{" "}
                    {row.status.replace("_", " ")}
                  </p>
                </div>
                {assignedIds.has(row.id) && (
                  <span className="badge bg-brand-soft text-brand">
                    you&apos;re on it
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <form action="/tech" className="flex gap-2">
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Tag, name or serial"
          className="input"
        />
        <button className="btn-primary shrink-0">Search</button>
      </form>

      {cleanQ &&
        (hits.length === 0 ? (
          <div className="card">
            <p className="muted">Nothing matches “{cleanQ}”.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {hits.map((hit) => (
              <div
                key={hit.id}
                className="card flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="min-w-0">
                  <p className="font-mono text-sm font-medium text-ink">
                    {hit.asset_tag ?? "—"}
                  </p>
                  <p className="truncate text-sm text-ink">
                    {hit.name ?? hit.models?.name ?? "—"}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {[hit.models?.name, hit.locations?.name]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </p>
                </div>

                {hit.status === "available" ? (
                  <form
                    action={checkoutAsset}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <input type="hidden" name="asset_id" value={hit.id} />
                    <ConditionSelect />
                    <input
                      name="notes"
                      maxLength={200}
                      placeholder="Note (optional)"
                      className="input w-44"
                    />
                    <button className="btn-primary shrink-0">Check out</button>
                  </form>
                ) : (
                  <StatusBadge status={hit.status} />
                )}
              </div>
            ))}
          </div>
        ))}

      <section className="card">
        <h2 className="card-title mb-3">Your open checkouts</h2>
        {open.length === 0 ? (
          <p className="muted">Nothing is checked out to you right now.</p>
        ) : (
          <ul className="row-divide">
            {open.map((row) => (
              <li key={row.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-medium text-ink">
                      {row.assets?.asset_tag ?? "—"}
                    </p>
                    <p className="truncate text-sm text-ink">
                      {row.assets?.name ?? row.assets?.models?.name ?? "—"}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      Out since{" "}
                      {row.checked_out_at
                        ? new Date(row.checked_out_at).toLocaleDateString()
                        : "—"}
                      {row.notes ? ` · ${row.notes}` : ""}
                    </p>
                  </div>
                  <form
                    action={checkinAsset}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <input type="hidden" name="checkout_id" value={row.id} />
                    <ConditionSelect />
                    <input
                      name="notes"
                      maxLength={200}
                      placeholder="Note (optional)"
                      className="input w-44"
                    />
                    <button className="btn-primary shrink-0">Check in</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
