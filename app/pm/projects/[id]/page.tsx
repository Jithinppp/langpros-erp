import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { getProfile } from "@/lib/auth";
import { isPmLike } from "@/lib/roles";
import { setProjectStatus, markCheckoutMissing, removeTech } from "../../actions";
import AssignTechForm from "@/components/assign-tech-form";
import { formatWhen, companyNow } from "@/lib/when";
import { initials } from "@/lib/initials";
import ProjectDetailsForm from "@/components/project-details-form";
import ProjectDetailsCard from "@/components/project-details-card";
import ProjectDateRanges from "@/components/project-date-ranges";
import SelectMenu from "@/components/select-menu";
import ConfirmAction from "@/components/confirm-action";
import { AddModal } from "@/components/entity-modal";
import GearSection from "./gear";
import DeleteProject from "@/components/delete-project";
import type { ProjectStatus } from "@/lib/types";
import { STATUS_STYLES } from "@/lib/project-status";
import type { ReactNode } from "react";
import { PlusIcon } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type ProjectRow = {
  id: string;
  job_id: string;
  status: ProjectStatus;
  color: string | null;
  event_name: string | null;
  event_start_date: string | null;
  event_end_date: string | null;
  load_in_date: string | null;
  load_out_date: string | null;
  venue: string | null;
  venue_id: string | null;
  gmap_url: string | null;
  hall_name: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  created_by: string | null;
  project_type_id: string | null;
  client_id: string | null;
  clients: { name: string | null } | null;
  venues: { name: string | null; gmap_url: string | null } | null;
  project_types: { name: string | null } | null;
};

const STATUSES: ProjectStatus[] = [
  "draft",
  "confirmed",
  "prep",
  "on_site",
  "completed",
  "cancelled",
];

export default async function ProjectDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    lineq?: string;
    cat?: string;
    page?: string;
    kpage?: string;
    bpage?: string;
    npage?: string;
    lpage?: string;
    tab?: string;
  }>;
}) {
  const { id } = await params;
  const { lineq, cat, page, kpage, bpage, npage, lpage, tab } =
    await searchParams;
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const supabase = await createServerClient();
  const profile = await getProfile();
  const isPM = isPmLike(profile?.role);

  type ReturnRow = {
    id: string;
    asset_id: string | null;
    unit_id: string | null;
    model_id: string | null;
    quantity: number | null;
    quantity_in: number | null;
    checked_out_at: string | null;
    checked_in_at: string | null;
    missing_at: string | null;
    user_id: string | null;
    assets: { name: string | null; asset_tag: string | null; ownership: string | null; purchases: { suppliers: { name: string | null } | null } | null } | null;
    numbered_units: { code: string | null } | null;
    models: { name: string | null } | null;
  };

  const { data: raw } = await supabase
    .from("projects")
    .select(
      "*, clients(name), project_types(name), venues(name, gmap_url)",
    )
    .eq("id", id)
    .single();
  if (!raw) notFound();
  const project = raw as unknown as ProjectRow;

  const [{ data: crewRows }, { data: techs }, { data: clients }, { data: venues }, { data: returnRows }] =
    await Promise.all([
      supabase
        .from("project_assignments")
        .select("user_id, created_at")
        .eq("project_id", id),
      supabase
        .from("profiles")
        .select("id, full_name")
        .eq("role", "TECH")
        .order("full_name"),
      supabase
        .from("clients")
        .select("id, name")
        .is("deleted_at", null)
        .order("name"),
      supabase
          .from("venues")
          .select("id, name, address, gmap_url")
          .is("deleted_at", null)
          .order("name"),
      fetchAllRows<ReturnRow>((from, to) =>
        supabase
          .from("checkouts")
          .select(
            "id, asset_id, unit_id, model_id, quantity, quantity_in, checked_out_at, checked_in_at, missing_at, user_id, assets(name, asset_tag, ownership, purchases(suppliers(name))), numbered_units(code), models(name)",
          )
          .eq("project_id", id)
          .order("checked_out_at", { ascending: false })
          .order("id")
          .range(from, to),
      ),
    ]);

  const crewIds = (crewRows ?? []).map((row) => row.user_id);
  const [crewProfilesResult, pmProfileResult] = await Promise.all([
    crewIds.length > 0
      ? supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", crewIds)
      : Promise.resolve({ data: [] as { id: string; full_name: string | null }[] }),
    project.created_by
      ? supabase
          .from("profiles")
          .select("full_name")
          .eq("id", project.created_by)
          .single()
      : Promise.resolve({ data: null as { full_name: string | null } | null }),
  ]);
  const crew: { id: string; name: string | null }[] =
    (crewProfilesResult.data ?? []).map((row) => ({
      id: row.id,
      name: row.full_name,
    }));
  const names = new Map(crew.map((c) => [c.id, c.name ?? "someone"]));
  const pmName = pmProfileResult.data?.full_name ?? null;

  const frozen =
    project.status === "completed" || project.status === "cancelled";

  const availableTechs = (techs ?? [])
    .filter((tech) => !crewIds.includes(tech.id))
    .map((tech) => ({
      id: tech.id,
      label: tech.full_name ?? tech.id.slice(0, 8),
    }));

  // ---- the wrap-up: what is still out, what came back short ----
  const returns = returnRows;
  const open = returns.filter((row) => !row.checked_in_at);
  const openAssets = open.filter((row) => row.asset_id);
  const openUnits = open.filter((row) => row.unit_id);
  const openCounts = open.filter((row) => row.model_id);
  const openUnresolved = open.filter((row) => !row.missing_at);
  const shortfalls = returns.filter(
    (row) =>
      row.checked_in_at &&
      row.quantity &&
      row.quantity_in != null &&
      row.quantity_in < row.quantity,
  );
  const everythingBack =
    returns.length > 0 &&
    openUnresolved.length === 0 &&
    shortfalls.length === 0;
  const allScannedOut = returns.length > 0 && open.length === 0;

  const loadOutPassed = project.load_out_date
    ? project.load_out_date.slice(0, 16) < companyNow()
    : false;
  const nudgeOnSite =
    (project.status === "confirmed" || project.status === "prep") &&
    allScannedOut;
  const nudgeComplete =
    ["confirmed", "prep", "on_site"].includes(project.status) &&
    loadOutPassed &&
    everythingBack;

  const I = (d: string) => (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4"
    >
      <path d={d} />
    </svg>
  );
  const rows: { label: string; value: string | null; icon?: ReactNode }[] = [
    { label: "Client", value: project.clients?.name ?? null, icon: I("M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z") },
    { label: "Type", value: project.project_types?.name ?? null, icon: I("M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01") },
    { label: "Event", value: project.event_name, icon: I("M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z") },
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
    { label: "PM in charge", value: pmName, icon: I("M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z") },
    { label: "Notes", value: project.notes, icon: I("M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8") },
  ];
  const mapUrl = project.gmap_url ?? project.venues?.gmap_url ?? null;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="page-title">
              {project.event_name ?? "Untitled project"}
            </h1>
            <p className="mt-1 font-mono text-[13px] text-muted">
              {project.job_id}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge variant="secondary"
                className={`badge ${STATUS_STYLES[project.status]}`}
              >
                {project.status.replace("_", " ")}
              </Badge>
              {project.clients?.name && (
                <Badge variant="secondary" className="badge bg-page text-muted">
                  {project.clients.name}
                </Badge>
              )}
              {frozen && (
                <Badge variant="secondary" className="badge bg-page text-muted">
                  read-only once completed or cancelled
                </Badge>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Route handlers stream a download; Link would client-navigate. */}
            <a href={areaLink(`/pm/projects/${project.id}/export/pdf`)} className="btn-ghost">
              PDF
            </a>
            <a href={areaLink(`/pm/projects/${project.id}/export/xls`)} className="btn-ghost">
              Excel
            </a>
            {isPM && <DeleteProject projectId={project.id} jobId={project.job_id} />}
          </div>
        </div>
      </div>

      {nudgeOnSite && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/15 bg-warning-soft px-4 py-3 text-sm text-warning">
          <span>All gear is scanned out. This show is live.</span>
          <form action={setProjectStatus}>
            <input type="hidden" name="id" value={project.id} />
            <input type="hidden" name="status" value="on_site" />
            <Button variant="secondary">Set on site</Button>
          </form>
        </div>
      )}

      {nudgeComplete && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-positive/15 bg-positive-soft px-4 py-3 text-sm text-positive">
          <span>The window has passed and everything is back.</span>
          <form action={setProjectStatus}>
            <input type="hidden" name="id" value={project.id} />
            <input type="hidden" name="status" value="completed" />
            <Button variant="secondary">Mark completed</Button>
          </form>
        </div>
      )}

      <ProjectDetailsCard
        canEdit={isPM && !frozen}
        details={
          <>
            {(() => {
              const has = (value: string | null) =>
                value !== null && value !== undefined && value !== "";
              const metaGroup = rows.filter(
                (row) =>
                  ["Client", "Type", "Event", "PM in charge"].includes(
                    row.label,
                  ) && has(row.value),
              );
              const placeGroup = rows.filter(
                (row) =>
                  ["Venue", "Address", "Notes"].includes(row.label) &&
                  has(row.value),
              );
              const renderGroup = (
                group: typeof rows,
                bordered: boolean,
              ) =>
                group.length === 0 ? null : (
                  <section
                    className={bordered ? "border-t border-line pt-5" : undefined}
                  >
                    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                      {group.map((row) => (
                        <div
                          key={row.label}
                          className={`flex items-start gap-3 ${
                            row.label === "Notes"
                              ? "sm:col-span-2 lg:col-span-3"
                              : ""
                          }`}
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-page text-muted">
                            {row.icon}
                          </span>
                          <div className="min-w-0">
                            <dt className="text-xs leading-4 text-muted">
                              {row.label}
                            </dt>
                            <dd
                              className={`mt-0.5 text-sm leading-5 break-words text-ink ${
                                row.label === "Notes"
                                  ? "font-normal whitespace-pre-line"
                                  : "font-medium"
                              }`}
                            >
                              {row.value}
                            </dd>
                          </div>
                        </div>
                      ))}
                    </dl>
                  </section>
                );
              const hasDates = Boolean(
                project.event_start_date ||
                  project.event_end_date ||
                  project.load_in_date ||
                  project.load_out_date,
              );
              return (
                <div className="space-y-5">
                  {renderGroup(metaGroup, false)}
                  {hasDates ? (
                    <section
                      className={
                        metaGroup.length > 0
                          ? "border-t border-line pt-5"
                          : undefined
                      }
                    >
                      <ProjectDateRanges
                        eventStart={project.event_start_date}
                        eventEnd={project.event_end_date}
                        loadIn={project.load_in_date}
                        loadOut={project.load_out_date}
                      />
                    </section>
                  ) : null}
                  {renderGroup(placeGroup, true)}
                </div>
              );
            })()}
            {mapUrl && (
              <a
                href={mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="link-quiet mt-3 inline-flex items-center gap-1.5"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="h-4 w-4"
                >
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 10m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0" />
                </svg>
                Open in Google Maps
              </a>
            )}
          </>
        }
        edit={
          <ProjectDetailsForm
            project={{
              id: project.id,
              event_name: project.event_name,
              event_start_date: project.event_start_date,
              event_end_date: project.event_end_date,
              load_in_date: project.load_in_date,
              load_out_date: project.load_out_date,
              client_id: project.client_id,
              venue_id: project.venue_id,
              hall_name: project.hall_name,
              address: project.address,
              city: project.city,
              gmap_url: project.gmap_url,
              color: project.color,
              notes: project.notes,
            }}
            clients={clients ?? []}
            venues={venues ?? []}
          />
        }
      />

      {isPM && (
        <section className="card">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <h2 className="card-title">Status</h2>
              <Badge variant="secondary" className={`badge ${STATUS_STYLES[project.status]}`}>
                {project.status.replace("_", " ")}
              </Badge>
            </div>
            {!frozen && (
              <form
                action={setProjectStatus}
                className="flex flex-wrap items-center gap-2"
              >
                <input type="hidden" name="id" value={project.id} />
                <SelectMenu
                  name="status"
                  ariaLabel="Change status"
                  defaultValue={project.status}
                  className="w-44"
                  capitalize
                  options={STATUSES.map((status) => ({
                    value: status,
                    label: status.replace("_", " "),
                  }))}
                />
                <Button variant="secondary">Update</Button>
              </form>
            )}
          </div>
        </section>
      )}

      <section id="crew" className="card">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="card-title">
            Crew
            <Badge variant="secondary" className="badge ml-2 bg-page text-muted">{crew.length}</Badge>
          </h2>
        </div>

        {crew.length === 0 ? (
          <p className="muted">No technicians assigned yet.</p>
        ) : (
          <ul className="-mx-1">
            {crew.map((member) => (
              <li
                key={member.id}
                className="flex items-center justify-between gap-3 border-b border-line px-1 py-3 last:border-0"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-[540] text-brand">
                    {initials(member.name)}
                  </span>
                  <span className="min-w-0 truncate text-sm font-medium text-ink">
                    {member.name ?? "Unnamed crew member"}
                  </span>
                </div>
                {isPM && !frozen && (
                  <ConfirmAction
                    action={removeTech}
                    hidden={{ project_id: project.id, user_id: member.id }}
                    triggerLabel={`Remove ${member.name ?? "crew member"} from this project`}
                    trigger="Remove"
                    triggerClassName="btn-small shrink-0"
                    toast="tech-removed"
                    title={`Remove ${member.name ?? "this technician"}?`}
                    description="They can no longer scan for this project. Their recorded scans stay."
                    confirmLabel="Remove technician"
                  />
                )}
              </li>
            ))}
          </ul>
        )}

        {isPM && !frozen && availableTechs.length > 0 && (
          <div className="mt-4 flex justify-end">
            <AddModal
              title="Add crew"
              trigger={
                <span className="btn-ghost">
                  <PlusIcon />
                  Add crew
                </span>
              }
            >
              <AssignTechForm
                projectId={project.id}
                techs={availableTechs}
              />
            </AddModal>
          </div>
        )}
      </section>

      <GearSection
        project={{
          id: project.id,
          job_id: project.job_id,
          event_name: project.event_name,
          status: project.status,
          load_in_date: project.load_in_date,
          load_out_date: project.load_out_date,
          event_start_date: project.event_start_date,
          event_end_date: project.event_end_date,
        }}
        isPM={isPM}
        cat={cat}
        lineq={lineq}
        page={page}
        kpage={kpage}
        bpage={bpage}
        npage={npage}
        lpage={lpage}
        tab={tab}
      />

      {returns.length > 0 && (
        <section className="card">
          <h2 className="card-title">Returns</h2>

          {everythingBack ? (
            <p className="mt-2 text-sm text-positive">
              Everything is back. Nothing outstanding.
            </p>
          ) : (
            <div className="mt-2 space-y-3">
              {openAssets.length > 0 && (
                <div>
                  <p className="section-label">
                    Items still out ({openAssets.length})
                  </p>
                  <ul className="mt-1 space-y-1">
                    {openAssets.map((row) => (
                      <li key={row.id} className="text-sm">
                        <Link
                          href={areaLink(`/inv/assets/${row.asset_id}`)}
                          className="font-mono text-[13px] font-medium text-brand"
                        >
                          {row.assets?.asset_tag ?? "—"}
                        </Link>
                        <span className="text-muted">
                          {" "}
                          {row.assets?.name ?? ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {openUnits.length > 0 && (
                <div>
                  <p className="section-label">
                    Units still out ({openUnits.length})
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    {openUnits
                      .slice(0, 5)
                      .map((row) => row.numbered_units?.code ?? "—")
                      .join(", ")}
                    {openUnits.length > 5 && ` … and ${openUnits.length - 5} more`}
                  </p>
                </div>
              )}

              {openCounts.length > 0 && (
                <div>
                  <p className="section-label">
                    Counts never confirmed back ({openCounts.length})
                  </p>
                  <ul className="mt-1 space-y-1 text-sm">
                    {openCounts.map((row) => (
                      <li key={row.id}>
                        {row.models?.name ?? "Count"}: {row.quantity} still out
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {shortfalls.length > 0 && (
                <div>
                  <p className="section-label">
                    Short returns ({shortfalls.length})
                  </p>
                  <ul className="mt-1 space-y-1 text-sm">
                    {shortfalls.map((row) => (
                      <li key={row.id}>
                        {row.models?.name ?? "Count"}: {row.quantity_in} of{" "}
                        {row.quantity} came back,{" "}
                        <span className="text-warning">
                          {row.quantity! - row.quantity_in!} missing
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="muted mt-1 text-xs">
                    Chase the client or log it against the sub-rent. INV can
                    retire a lost unit from its page.
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {openUnresolved.length > 0 && (
        <section className="card">
          <h2 className="card-title mb-3">
            Outstanding &amp; Missing Gear
          </h2>
          <p className="muted mb-3">
            These items are still out. Check them in from Tech, or mark them
            missing so this project can complete.
          </p>
          <ul className="row-divide mb-3">
            {openUnresolved.map((row) => {
              const label =
                row.assets?.asset_tag ??
                row.numbered_units?.code ??
                row.models?.name ??
                "Item";
              return (
                <li key={row.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="text-sm text-ink">{label}</p>
                  </div>
                  <form
                    action={markCheckoutMissing}
                    className="flex items-center gap-2"
                  >
                    <input type="hidden" name="checkout_id" value={row.id} />
                    <input type="hidden" name="project_id" value={project.id} />
                    <Input
                      name="notes"
                      placeholder="Notes (optional)"
                      aria-label="Note for this item"
                      className="input w-40"
                    />
                    <Button variant="secondary" size="sm">Mark missing</Button>
                  </form>
                </li>
              );
            })}
          </ul>
          <p className="muted">
            PMs assigned to this project and inventory managers can mark items
            missing.
          </p>
        </section>
      )}


      <section className="card">
        <h2 className="card-title mb-3">Gear history</h2>
        {returns.length === 0 ? (
          <p className="muted">Nothing has moved on this project yet.</p>
        ) : (
          <ul className="row-divide">
            {returns.slice(0, 25).map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="text-ink">
                    {row.assets ? (
                      <Link
                        href={areaLink(`/inv/assets/${row.asset_id}`)}
                        className="font-mono text-[13px] font-medium text-brand"
                      >
                        {row.assets?.asset_tag ?? "—"}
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
                      {row.assets ? ` ${row.assets?.name ?? ""}` : ""}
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
                    {row.missing_at ? " · marked missing" : ""}
                  </p>
                </div>
                {row.checked_in_at ? (
                  <Badge variant="secondary" className="badge bg-positive-soft text-positive">
                    in {formatWhen(row.checked_in_at)}
                  </Badge>
                ) : row.missing_at ? (
                  <Badge variant="secondary" className="badge bg-warning-soft text-warning">missing</Badge>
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
