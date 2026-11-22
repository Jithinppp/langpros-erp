import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { createProject } from "../actions";

export default async function NewProjectPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const profile = await getProfile();
  if (profile?.role !== "PM") redirect("/pm");
  const supabase = await createServerClient();

  const [{ data: clients }, { data: types }, { data: venues }] =
    await Promise.all([
      supabase.from("clients").select("id, name").order("name"),
      supabase.from("project_types").select("id, name, code").order("name"),
      supabase.from("venues").select("id, name").order("name"),
    ]);

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Projects</p>
        <h1 className="page-title mt-1">New project</h1>
        <p className="muted mt-1">
          The job number is assigned automatically when you save, like
          JOB-20261122-001. Types and venues are managed in{" "}
          <Link href="/pm/utils" className="text-brand hover:underline">
            Utils
          </Link>
          .
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <form action={createProject} className="card form-stack max-w-2xl">
        <div className="form-grid">
          <label>
            <span className="label">Client</span>
            <select name="client_id" className="input select">
              <option value="">— none —</option>
              {(clients ?? []).map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Type</span>
            <select name="project_type_id" className="input select">
              <option value="">— none —</option>
              {(types ?? []).map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                  {type.code ? ` (${type.code})` : ""}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label>
          <span className="label">Event name</span>
          <input name="event_name" maxLength={160} className="input" />
        </label>

        <div className="form-grid">
          <label>
            <span className="label">Event start date</span>
            <input name="event_start_date" type="datetime-local" className="input" />
            <span className="mt-1 block text-xs text-muted">
              The first show day and its start time.
            </span>
          </label>
          <label>
            <span className="label">Event end date</span>
            <input name="event_end_date" type="datetime-local" className="input" />
            <span className="mt-1 block text-xs text-muted">
              The last show day and end time — same as start for one-day shows.
            </span>
          </label>
        </div>

        <div className="form-grid">
          <label>
            <span className="label">Load-in date</span>
            <input name="load_in_date" type="datetime-local" className="input" />
            <span className="mt-1 block text-xs text-muted">
              Gear goes into the venue, at this time — before the show.
            </span>
          </label>
          <label>
            <span className="label">Load-out date</span>
            <input name="load_out_date" type="datetime-local" className="input" />
            <span className="mt-1 block text-xs text-muted">
              Gear comes out, at this time — after the show.
            </span>
          </label>
        </div>

        <div className="form-grid">
          <label>
            <span className="label">Venue</span>
            <select name="venue_id" className="input select">
              <option value="">— none —</option>
              {(venues ?? []).map((venue) => (
                <option key={venue.id} value={venue.id}>
                  {venue.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Hall</span>
            <input name="hall_name" maxLength={120} className="input" />
          </label>
        </div>

        <div className="form-grid">
          <label>
            <span className="label">Address</span>
            <input name="address" maxLength={240} className="input" />
          </label>
          <label>
            <span className="label">City</span>
            <input name="city" maxLength={120} className="input" />
          </label>
        </div>

        <label>
          <span className="label">Google Maps link</span>
          <input
            name="gmap_url"
            maxLength={500}
            placeholder="https://maps.google.com/… (optional)"
            className="input"
          />
        </label>

        <label>
          <span className="label">Notes</span>
          <textarea name="notes" rows={2} maxLength={500} className="input" />
        </label>

        <div className="form-actions">
          <Link href="/pm" className="btn-ghost">
            Cancel
          </Link>
          <button className="btn-primary">Create project</button>
        </div>
      </form>
    </div>
  );
}
