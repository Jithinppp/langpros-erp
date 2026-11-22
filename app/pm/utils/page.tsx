import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import ConfirmAction from "@/components/confirm-action";
import ProjectTypeEditor from "@/components/project-type-editor";
import VenueEditor from "@/components/venue-editor";
import {
  createProjectType,
  removeProjectType,
  createVenue,
  removeVenue,
} from "../actions";
import type { ProjectType, Venue } from "@/lib/types";

export default async function UtilsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createServerClient();
  const profile = await getProfile();
  const isPM = profile?.role === "PM";

  const [{ data: types }, { data: venues }] = await Promise.all([
    supabase
      .from("project_types")
      .select("id, name, code, description")
      .order("name"),
    supabase.from("venues").select("*").order("name"),
  ]);
  const typeRows = (types ?? []) as ProjectType[];
  const venueRows = (venues ?? []) as Venue[];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Projects</p>
        <h1 className="page-title mt-1">Utils</h1>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {/* Project types ------------------------------------------------ */}
        <section className="card">
          <div className="flex items-center justify-between gap-3">
            <h2 className="card-title">Project types</h2>
            <span className="badge bg-page text-muted">{typeRows.length}</span>
          </div>

          {isPM && (
            <form action={createProjectType} className="form-stack mt-4">
              <div className="form-grid">
                <label>
                  <span className="label">Name</span>
                  <input
                    name="name"
                    required
                    maxLength={80}
                    placeholder="SI, dry hire…"
                    className="input"
                  />
                </label>
                <label>
                  <span className="label">Code</span>
                  <input
                    name="code"
                    required
                    maxLength={12}
                    pattern="[A-Za-z0-9_-]*"
                    placeholder="SI"
                    className="input font-mono"
                  />
                </label>
              </div>
              <label>
                <span className="label">Description</span>
                <input
                  name="description"
                  maxLength={500}
                  placeholder="What this type covers (optional)"
                  className="input"
                />
              </label>
              <div className="form-actions">
                <button className="btn-primary">Add type</button>
              </div>
            </form>
          )}

          {typeRows.length === 0 ? (
            <p className="muted mt-4">
              No types yet — add SI, RSI, dry hire, AV…
            </p>
          ) : (
            <ul className="row-divide mt-4">
              {typeRows.map((type) => (
                <li
                  key={type.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm text-ink">
                      {type.name}
                      {type.code && (
                        <span className="badge ml-2 bg-page font-mono text-muted">
                          {type.code}
                        </span>
                      )}
                    </p>
                    {type.description && (
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {type.description}
                      </p>
                    )}
                  </div>
                  {isPM && (
                    <div className="flex shrink-0 items-center gap-1">
                      <ProjectTypeEditor type={type} />
                      <ConfirmAction
                        action={removeProjectType}
                        hidden={{ id: type.id }}
                        trigger="✕"
                        triggerClassName="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                        triggerLabel={`Remove ${type.name}`}
                        title={`Remove ${type.name}?`}
                        description="Projects using this type block the removal."
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Venues -------------------------------------------------------- */}
        <section className="card">
          <div className="flex items-center justify-between gap-3">
            <h2 className="card-title">Venues</h2>
            <span className="badge bg-page text-muted">{venueRows.length}</span>
          </div>

          {isPM && (
            <form action={createVenue} className="form-stack mt-4">
              <div className="form-grid">
                <label>
                  <span className="label">Name</span>
                  <input
                    name="name"
                    required
                    maxLength={120}
                    className="input"
                  />
                </label>
                <label>
                  <span className="label">Address</span>
                  <input name="address" maxLength={240} className="input" />
                </label>
              </div>
              <label>
                <span className="label">Google Maps link</span>
                <input
                  name="gmap_url"
                  maxLength={500}
                  placeholder="https://maps.google.com/…"
                  className="input"
                />
              </label>
              <div className="form-grid">
                <label>
                  <span className="label">Venue contact</span>
                  <input name="contact" maxLength={120} className="input" />
                </label>
                <label>
                  <span className="label">Phone</span>
                  <input name="phone" maxLength={60} className="input" />
                </label>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex items-center gap-2 rounded-lg border border-line bg-page px-3 py-2.5 text-sm text-ink">
                  <input type="checkbox" name="passes_required" className="accent-brand" />
                  Access passes required
                </label>
                <label className="flex items-center gap-2 rounded-lg border border-line bg-page px-3 py-2.5 text-sm text-ink">
                  <input type="checkbox" name="ppe_required" className="accent-brand" />
                  Safety PPE required
                </label>
              </div>
              <label>
                <span className="label">Notes</span>
                <input
                  name="notes"
                  maxLength={500}
                  placeholder="Dock access, parking, power…"
                  className="input"
                />
              </label>
              <div className="form-actions">
                <button className="btn-primary">Add venue</button>
              </div>
            </form>
          )}

          {venueRows.length === 0 ? (
            <p className="muted mt-4">
              No venues yet — add the places you keep going back to.
            </p>
          ) : (
            <ul className="row-divide mt-4">
              {venueRows.map((venue) => (
                <li
                  key={venue.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm text-ink">
                      {venue.name}
                      {venue.gmap_url && (
                        <a
                          href={venue.gmap_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-2 text-xs font-medium text-brand hover:underline"
                        >
                          map
                        </a>
                      )}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {[
                        venue.address,
                        venue.contact,
                        venue.phone,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </p>
                    {(venue.passes_required || venue.ppe_required) && (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {venue.passes_required && (
                          <span className="badge bg-amber-50 text-amber-700">
                            passes required
                          </span>
                        )}
                        {venue.ppe_required && (
                          <span className="badge bg-amber-50 text-amber-700">
                            PPE required
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  {isPM && (
                    <div className="flex shrink-0 items-center gap-1">
                      <VenueEditor venue={venue} />
                      <ConfirmAction
                        action={removeVenue}
                        hidden={{ id: venue.id }}
                        trigger="✕"
                        triggerClassName="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                        triggerLabel={`Remove ${venue.name}`}
                        title={`Remove ${venue.name}?`}
                        description="Projects using this venue lose the link but keep their own address details."
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
