"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { createProject, type FormState } from "@/app/pm/actions";
import { validateProjectDates, type ProjectDateErrors } from "@/lib/schedule";
import ColorPicker from "@/components/color-picker";

// Dates validate as you pick them — the same shared rules the server runs —
// and a blocked submit keeps the form put instead of jumping to the top.
export default function ProjectForm({
  clients,
  types,
  venues,
}: {
  clients: { id: string; name: string }[];
  types: { id: string; name: string; code: string | null }[];
  venues: { id: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(createProject, undefined);

  const [dates, setDates] = useState({
    event_start_date: "",
    event_end_date: "",
    load_in_date: "",
    load_out_date: "",
  });
  const liveErrors = validateProjectDates(dates) as ProjectDateErrors;

  const set = (field: keyof typeof dates) => (value: string) =>
    setDates((prev) => ({ ...prev, [field]: value }));

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (Object.keys(liveErrors).length > 0) event.preventDefault();
      }}
      className="card form-stack max-w-2xl"
    >
      <div className="form-grid">
        <label>
          <span className="label">Client</span>
          <select name="client_id" className="input select">
            <option value="">— none —</option>
            {clients.map((client) => (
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
            {types.map((type) => (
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

      <div>
        <span className="label">Calendar colour</span>
        <div className="mt-1">
          <ColorPicker name="color" />
        </div>
        <span className="mt-1 block text-xs text-muted">
          Auto rotates through the palette by job number.
        </span>
      </div>

      <div className="form-grid">
        <label>
          <span className="label">Event start</span>
          <input
            name="event_start_date"
            type="datetime-local"
            value={dates.event_start_date}
            onChange={(event) => set("event_start_date")(event.target.value)}
            className="input"
          />
          <span className="mt-1 block text-xs text-muted">
            The first show day and its start time.
          </span>
          {liveErrors.event_start_date && (
            <p className="mt-1 text-xs text-red-700">
              {liveErrors.event_start_date}
            </p>
          )}
        </label>
        <label>
          <span className="label">Event end</span>
          <input
            name="event_end_date"
            type="datetime-local"
            value={dates.event_end_date}
            onChange={(event) => set("event_end_date")(event.target.value)}
            className="input"
          />
          <span className="mt-1 block text-xs text-muted">
            The last show day and end time — same as start for one-day shows.
          </span>
          {liveErrors.event_end_date && (
            <p className="mt-1 text-xs text-red-700">
              {liveErrors.event_end_date}
            </p>
          )}
        </label>
      </div>

      <div className="form-grid">
        <label>
          <span className="label">Load-in</span>
          <input
            name="load_in_date"
            type="datetime-local"
            value={dates.load_in_date}
            onChange={(event) => set("load_in_date")(event.target.value)}
            className="input"
          />
          <span className="mt-1 block text-xs text-muted">
            Gear goes into the venue, at this time — before the show.
          </span>
          {liveErrors.load_in_date && (
            <p className="mt-1 text-xs text-red-700">
              {liveErrors.load_in_date}
            </p>
          )}
        </label>
        <label>
          <span className="label">Load-out</span>
          <input
            name="load_out_date"
            type="datetime-local"
            value={dates.load_out_date}
            onChange={(event) => set("load_out_date")(event.target.value)}
            className="input"
          />
          <span className="mt-1 block text-xs text-muted">
            Gear comes out, at this time — after the show.
          </span>
          {liveErrors.load_out_date && (
            <p className="mt-1 text-xs text-red-700">
              {liveErrors.load_out_date}
            </p>
          )}
        </label>
      </div>

      <div className="form-grid">
        <label>
          <span className="label">Venue</span>
          <select name="venue_id" className="input select">
            <option value="">— none —</option>
            {venues.map((venue) => (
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

      {state?.error && !state.field && (
        <p className="text-sm text-red-700">{state.error}</p>
      )}

      <div className="form-actions">
        <Link href="/pm" className="btn-ghost">
          Cancel
        </Link>
        <button
          disabled={pending || Object.keys(liveErrors).length > 0}
          className="btn-primary"
        >
          {pending ? "Saving…" : "Create project"}
        </button>
      </div>
    </form>
  );
}
