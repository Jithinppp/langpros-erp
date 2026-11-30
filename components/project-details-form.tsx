"use client";

import { useActionState, useState } from "react";
import { updateProject, type FormState } from "@/app/pm/actions";
import ColorPicker from "@/components/color-picker";

function FieldError({ state, field }: { state: FormState; field: string }) {
  if (state?.field !== field) return null;
  return <p role="alert" className="mt-1 text-xs text-red-700">{state.error}</p>;
}

// Edit details: errors land under the field that caused them.
export default function ProjectDetailsForm({
  project,
  clients,
  venues,
}: {
  project: {
    id: string;
    event_name: string | null;
    event_start_date: string | null;
    event_end_date: string | null;
    load_in_date: string | null;
    load_out_date: string | null;
    client_id: string | null;
    venue_id: string | null;
    hall_name: string | null;
    address: string | null;
    city: string | null;
    gmap_url: string | null;
    color: string | null;
    notes: string | null;
  };
  clients: { id: string; name: string }[];
  venues: { id: string; name: string; address: string | null; gmap_url: string | null }[];
}) {
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(updateProject, undefined);
  // Address and map stay locally controlled so picking a venue can autofill
  // them; everything else posts as defaultValue.
  const [address, setAddress] = useState(project.address ?? "");
  const [gmap, setGmap] = useState(project.gmap_url ?? "");

  return (
    <form action={formAction} className="form-stack">
      <input type="hidden" name="id" value={project.id} />
      <div className="form-grid">
        <label>
          <span className="label">Event name</span>
          <input
            name="event_name"
            defaultValue={project.event_name ?? ""}
            maxLength={160}
            placeholder="e.g. Annual Gala 2026"
            className="input"
          />
        </label>
        <label>
          <span className="label">Client</span>
          <select
            name="client_id"
            defaultValue={project.client_id ?? ""}
            className="input select"
          >
            <option value="">— none —</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="form-grid">
        <label>
          <span className="label">Event start</span>
          <input
            name="event_start_date"
            type="datetime-local"
            defaultValue={project.event_start_date?.slice(0, 16) ?? ""}
            aria-invalid={state?.field === "event_start_date" || undefined}
            className="input"
          />
          <span className="mt-1 block text-xs text-muted">
            The first show day and its start time.
          </span>
          <FieldError state={state} field="event_start_date" />
        </label>
        <label>
          <span className="label">Event end</span>
          <input
            name="event_end_date"
            type="datetime-local"
            defaultValue={project.event_end_date?.slice(0, 16) ?? ""}
            aria-invalid={state?.field === "event_end_date" || undefined}
            className="input"
          />
          <span className="mt-1 block text-xs text-muted">
            The last show day and end time — same as start for one-day shows.
          </span>
          <FieldError state={state} field="event_end_date" />
        </label>
      </div>
      <div className="form-grid">
        <label>
          <span className="label">Load-in</span>
          <input
            name="load_in_date"
            type="datetime-local"
            defaultValue={project.load_in_date?.slice(0, 16) ?? ""}
            aria-invalid={state?.field === "load_in_date" || undefined}
            className="input"
          />
          <span className="mt-1 block text-xs text-muted">
            Gear goes into the venue, at this time — before the show.
          </span>
          <FieldError state={state} field="load_in_date" />
        </label>
        <label>
          <span className="label">Load-out</span>
          <input
            name="load_out_date"
            type="datetime-local"
            defaultValue={project.load_out_date?.slice(0, 16) ?? ""}
            aria-invalid={state?.field === "load_out_date" || undefined}
            className="input"
          />
          <span className="mt-1 block text-xs text-muted">
            Gear comes out, at this time — after the show.
          </span>
          <FieldError state={state} field="load_out_date" />
        </label>
      </div>
      <div className="form-grid">
        <label>
          <span className="label">Venue</span>
          <select
            name="venue_id"
            defaultValue={project.venue_id ?? ""}
            onChange={(event) => {
              // Autofill from the venue record, only into still-empty fields.
              const venue = venues.find((v) => v.id === event.target.value);
              if (!venue) return;
              if (!address && venue.address) {
                setAddress(venue.address);
              }
              if (!gmap && venue.gmap_url) {
                setGmap(venue.gmap_url);
              }
            }}
            className="input select"
          >
            <option value="">— none —</option>
            {venues.map((venue) => (
              <option key={venue.id} value={venue.id}>
                {venue.name}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs text-muted">
            Picking a venue fills its address and map link when empty.
          </span>
        </label>
        <label>
          <span className="label">Hall</span>
          <input
            name="hall_name"
            defaultValue={project.hall_name ?? ""}
            maxLength={120}
            placeholder="e.g. Sheikh Rashid Hall"
            className="input"
          />
        </label>
      </div>
      <div className="form-grid">
        <label>
          <span className="label">Address</span>
          <input
            name="address"
            defaultValue={project.address ?? ""}
            maxLength={240}
            placeholder="e.g. Sheikh Zayed Rd, Dubai"
            className="input"
          />
        </label>
        <label>
          <span className="label">City</span>
          <input
            name="city"
            defaultValue={project.city ?? ""}
            maxLength={120}
            placeholder="e.g. Dubai"
            className="input"
          />
        </label>
      </div>
      <label>
        <span className="label">Google Maps link</span>
        <input
          name="gmap_url"
          value={gmap}
          onChange={(event) => setGmap(event.target.value)}
          maxLength={500}
          placeholder="https://maps.google.com/… (optional)"
          className="input"
        />
      </label>
      <div>
        <span className="label">Calendar colour</span>
        <div className="mt-1">
          <ColorPicker name="color" defaultValue={project.color ?? ""} />
        </div>
        <span className="mt-1 block text-xs text-muted">
          Auto falls back to the status colour.
        </span>
      </div>

      <label>
        <span className="label">Notes</span>
        <textarea
          name="notes"
          rows={2}
          maxLength={500}
          defaultValue={project.notes ?? ""}
          placeholder="Anything the crew should know"
          className="input"
        />
      </label>

      {state?.error && !state.field && (
        <p role="alert" className="text-sm text-red-700">{state.error}</p>
      )}

      <div className="form-actions justify-end">
        <button disabled={pending} className="btn-primary">
          {pending ? "Saving…" : "Save details"}
        </button>
      </div>
    </form>
  );
}
