import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { formatWhen } from "@/lib/when";
import type { ProjectStatus } from "@/lib/types";

type JobRow = {
  id: string;
  job_id: string;
  status: ProjectStatus;
  event_name: string | null;
  load_in_date: string | null;
  load_out_date: string | null;
  clients: { name: string | null } | null;
};

type CheckoutRow = {
  id: string;
  asset_id: string | null;
  unit_id: string | null;
  model_id: string | null;
  quantity: number | null;
  assets: { asset_tag: string | null; name: string | null } | null;
  models: { name: string | null } | null;
  numbered_units: { code: string | null } | null;
  projects: { id: string; job_id: string } | null;
};

function active(status: string) {
  return status !== "completed" && status !== "cancelled";
}

// The tech's morning: the jobs they are crewed on, and what is still in
// their hands from the last one.
export default async function TechDashboardPage() {
  const supabase = await createServerClient();
  const { data: me } = await supabase.auth.getUser();
  const myId = me.user?.id ?? "";

  const [{ data: assignments }, { data: checkoutData }] = await Promise.all([
    supabase
      .from("project_assignments")
      .select("project_id")
      .eq("user_id", myId),
    supabase
      .from("checkouts")
      .select(
        "id, asset_id, unit_id, model_id, quantity, assets(asset_tag, name), models(name), numbered_units(code), projects(id, job_id)",
      )
      .eq("user_id", myId)
      .is("checked_in_at", null)
      .order("checked_out_at", { ascending: false })
      .limit(200),
  ]);

  const ids = (assignments ?? []).map((row) => row.project_id);
  const { data: projectRows } = await supabase
    .from("projects")
    .select(
      "id, job_id, status, event_name, load_in_date, load_out_date, clients(name)",
    )
    .in("id", ids.length > 0 ? ids : ["00000000-0000-0000-0000-000000000000"])
    .order("load_in_date");
  const jobs = ((projectRows ?? []) as unknown as JobRow[]).filter((job) =>
    active(job.status),
  );

  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date();
  soon.setDate(soon.getDate() + 14);
  const horizon = soon.toISOString().slice(0, 10);

  // Live now or loading in within two weeks.
  const upcoming = jobs.filter(
    (job) =>
      (job.load_out_date && job.load_out_date.slice(0, 10) >= today) ||
      (job.load_in_date &&
        job.load_in_date.slice(0, 10) >= today &&
        job.load_in_date.slice(0, 10) <= horizon),
  );

  const checkouts = (checkoutData ?? []) as unknown as CheckoutRow[];
  const itemsOut = checkouts.filter((row) => row.asset_id).length;
  const unitsOut = checkouts.filter((row) => row.unit_id).length;
  const countsOut = checkouts.filter((row) => row.model_id).length;

  const cards = [
    { label: "My jobs", value: jobs.length },
    { label: "Items still out", value: itemsOut },
    { label: "Units still out", value: unitsOut },
    { label: "Counts open", value: countsOut },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Field</p>
        <h1 className="page-title mt-1">Dashboard</h1>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="tile flex min-h-[92px] flex-col justify-between gap-3"
          >
            <span className="section-label">{card.label}</span>
            <p className="text-[28px] leading-8 font-semibold tracking-[-0.035em] text-ink">
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <section className="card">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="card-title">Live and upcoming</h2>
          <Link href="/tech" className="link-quiet">
            All my projects
          </Link>
        </div>

        {upcoming.length === 0 ? (
          <p className="muted py-4">
            Nothing live or loading in the next two weeks.
          </p>
        ) : (
          <ul className="row-divide">
            {upcoming.slice(0, 8).map((job) => (
              <li
                key={job.id}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <span className="min-w-0 truncate text-ink">
                  <Link
                    href={`/tech/projects/${job.id}`}
                    className="font-mono text-[13px] font-medium text-brand hover:underline"
                  >
                    {job.job_id}
                  </Link>
                  <span className="text-muted">
                    {" "}
                    {[job.clients?.name, job.event_name]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </span>
                </span>
                <span className="shrink-0 text-muted">
                  {formatWhen(job.load_in_date) ?? "?"} →{" "}
                  {formatWhen(job.load_out_date) ?? "?"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2 className="card-title mb-2">Still in your hands</h2>
        {checkouts.length === 0 ? (
          <p className="muted py-4">Nothing outstanding.</p>
        ) : (
          <ul className="row-divide">
            {checkouts.slice(0, 12).map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <span className="min-w-0 truncate text-ink">
                  {row.assets?.asset_tag ? (
                    <>
                      <span className="font-mono text-[13px] font-medium">
                        {row.assets.asset_tag}
                      </span>
                      <span className="text-muted"> {row.assets.name ?? ""}</span>
                    </>
                  ) : row.numbered_units?.code ? (
                    <>
                      <span className="font-mono text-[13px] font-medium">
                        {row.numbered_units.code}
                      </span>
                      <span className="text-muted"> unit</span>
                    </>
                  ) : (
                    <>
                      <span className="text-muted">
                        {row.models?.name ?? "Count"} — {row.quantity ?? "?"} out
                      </span>
                    </>
                  )}
                </span>
                {row.projects && (
                  <Link
                    href={`/tech/projects/${row.projects.id}`}
                    className="shrink-0 font-mono text-[13px] font-medium text-brand hover:underline"
                  >
                    {row.projects.job_id}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
