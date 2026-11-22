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
        <p className="muted mt-1">
          The small lists the projects pick from: types and venues.
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="card">
        <h2 className="card-title mb-3">Project types</h2>

        {typeRows.length === 0 ? (
          <p className="muted">No types yet — add SI, RSI, dry hire, AV…</p>
        ) : (
          <ul className="row-divide mb-4">
            {typeRows.map((type) => (
              <li
                key={type.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="text-sm">
                  <span className="text-ink">{type.name}</span>
                  {type.code && (
                    <span className="ml-2 font-mono text-xs text-muted">
                      {type.code}
                    </span>
                  )}
                </div>
                {isPM && (
                  <ConfirmAction
                    action={removeProjectType}
                    hidden={{ id: type.id }}
                    trigger="Remove"
                    triggerClassName="btn-small"
                    title={`Remove ${type.name}?`}
                    description="Projects using this type block the removal."
                  />
                )}
              </li>
            ))}
          </ul>
        )}

        {isPM && (
          <form action={createProjectType} className="form-section flex gap-2">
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
              className="input w-32 shrink-0"
            />
            <button className="btn-primary shrink-0">Add type</button>
          </form>
        )}
      </section>

      <section className="card">
        <h2 className="card-title mb-3">Venues</h2>

        {venueRows.length === 0 ? (
          <p className="muted">No venues yet — add the places you keep going
            back to.</p>
        ) : (
          <ul className="row-divide mb-4">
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
                    {venue.address ?? "—"}
                  </p>
                </div>
                {isPM && (
                  <ConfirmAction
                    action={removeVenue}
                    hidden={{ id: venue.id }}
                    trigger="Remove"
                    triggerClassName="btn-small"
                    title={`Remove ${venue.name}?`}
                    description="Projects using this venue lose the link but keep their own address details."
                  />
                )}
              </li>
            ))}
          </ul>
        )}

        {isPM && (
          <form action={createVenue} className="form-stack form-section">
            <div className="form-grid">
              <label>
                <span className="label">Name</span>
                <input name="name" required maxLength={120} className="input" />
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
            <label>
              <span className="label">Notes</span>
              <input name="notes" maxLength={500} className="input" />
            </label>
            <div className="form-actions">
              <button className="btn-primary">Add venue</button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
