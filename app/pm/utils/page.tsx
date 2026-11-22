import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import ConfirmAction from "@/components/confirm-action";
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
    supabase.from("project_types").select("id, name, code").order("name"),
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
            <span className="badge bg-page text-muted">
              {typeRows.length}
            </span>
          </div>

          {isPM && (
            <form
              action={createProjectType}
              className="form-section mt-4 flex gap-2"
            >
              <input
                name="name"
                placeholder="Name (SI, dry hire)"
                required
                maxLength={80}
                className="input"
              />
              <input
                name="code"
                placeholder="Code (SI)"
                required
                maxLength={12}
                pattern="[A-Za-z0-9_-]*"
                className="input w-28 shrink-0"
              />
              <button className="btn-primary shrink-0">Add</button>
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
                  <span className="text-sm text-ink">{type.name}</span>
                  <div className="flex items-center gap-2">
                    {type.code && (
                      <span className="badge bg-page font-mono text-muted">
                        {type.code}
                      </span>
                    )}
                    {isPM && (
                      <ConfirmAction
                        action={removeProjectType}
                        hidden={{ id: type.id }}
                        trigger="✕"
                        triggerClassName="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                        triggerLabel={`Remove ${type.name}`}
                        title={`Remove ${type.name}?`}
                        description="Projects using this type block the removal."
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Venues -------------------------------------------------------- */}
        <section className="card">
          <div className="flex items-center justify-between gap-3">
            <h2 className="card-title">Venues</h2>
            <span className="badge bg-page text-muted">
              {venueRows.length}
            </span>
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
                    {venue.address && (
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {venue.address}
                      </p>
                    )}
                  </div>
                  {isPM && (
                    <ConfirmAction
                      action={removeVenue}
                      hidden={{ id: venue.id }}
                      trigger="✕"
                      triggerClassName="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                      triggerLabel={`Remove ${venue.name}`}
                      title={`Remove ${venue.name}?`}
                      description="Projects using this venue lose the link but keep their own address details."
                    />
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
