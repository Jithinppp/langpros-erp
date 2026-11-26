"use client";

import { useActionState, useState } from "react";
import { updateProject, type FormState } from "@/app/pm/actions";
import { validateProjectDates } from "@/lib/schedule";
import { projectFormSchema } from "@/lib/forms";
import { useFormValidation } from "@/lib/use-form-validation";
import ColorPicker from "@/components/color-picker";
import FieldError from "@/components/field-error";

// Edit details: errors land under the field that caused them. Controlled
// inputs keep the user's input on validation error instead of resetting to
// the server's default values.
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

  const form = useFormValidation(projectFormSchema, {
    event_name: project.event_name ?? "",
    hall_name: project.hall_name ?? "",
    address: project.address ?? "",
    city: project.city ?? "",
    gmap_url: project.gmap_url ?? "",
    notes: project.notes ?? "",
    color: project.color ?? "",
  });

  // Dates validate as you pick them, shared with the server.
  const [dates, setDates] = useState({
    event_start_date: project.event_start_date?.slice(0, 16) ?? "",
    event_end_date: project.event_end_date?.slice(0, 16) ?? "",
    load_in_date: project.load_in_date?.slice(0, 16) ?? "",
    load_out_date: project.load_out_date?.slice(0, 16) ?? "",
  });
  const dateErrors = validateProjectDates(dates) as {
    event_start_date?: string;
    event_end_date?: string;
    load_in_date?: string;
    load_out_date?: string;
  };
  const setDate = (field: keyof typeof dates) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setDates((prev) => ({ ...prev, [field]: event.target.value }));

  // Address and map stay locally controlled so picking a venue can autofill
  // them; everything else posts via form.bind.
  const [address, setAddress] = useState(project.address ?? "");
  const [gmap, setGmap] = useState(project.gmap_url ?? "");

  const invalid =
    Object.keys(dateErrors).length > 0 || Object.keys(form.errors).length > 0;

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!form.valid() || invalid) event.preventDefault();
      }}
      className="form-stack"
    >
      <input type="hidden" name="id" value={project.id} />
      <div className="form-grid">
        <label>
          <span className="label">Event name</span>
          <input
            {...form.bind("event_name")}
            name="event_name"
            maxLength={160}
            placeholder="e.g. Annual Gala 2026"
            className="input"
          />
          <FieldError error={form.errors.event_name} />
        </label>
        <label>
          <span className="label">Client</span>
          <select name="client_id" defaultValue={project.client_id ?? ""} className="input select">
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
            value={dates.event_start_date}
            onChange={setDate("event_start_date")}
            className="input"
          />
          <span className="mt-1 block text-xs text-muted">
            The first show day and its start time.
          </span>
          {dateErrors.event_start_date && (
            <p className="mt-1 text-xs text-red-700">{dateErrors.event_start_date}</p>
          )}
        </label>
        <label>
          <span className="label">Event end</span>
          <input
            name="event_end_date"
            type="datetime-local"
            value={dates.event_end_date}
            onChange={setDate("event_end_date")}
            className="input"
          />
          <span className="mt-1 block text-xs text-muted">
            The last show day and end time — same as start for one-day shows.
          </span>
          {dateErrors.event_end_date && (
            <p className="mt-1 text-xs text-red-700">{dateErrors.event_end_date}</p>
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
            onChange={setDate("load_in_date")}
            className="input"
          />
          <span className="mt-1 block text-xs text-muted">
            Gear goes into the venue, at this time — before the show.
          </span>
          {dateErrors.load_in_date && (
            <p className="mt-1 text-xs text-red-700">{dateErrors.load_in_date}</p>
          )}
        </label>
        <label>
          <span className="label">Load-out</span>
          <input
            name="load_out_date"
            type="datetime-local"
            value={dates.load_out_date}
            onChange={setDate("load_out_date")}
            className="input"
          />
          <span className="mt-1 block text-xs text-muted">
            Gear comes out, at this time — after the show.
          </span>
          {dateErrors.load_out_date && (
            <p className="mt-1 text-xs text-red-700">{dateErrors.load_out_date}</p>
          )}
        </label>
      </div>
      <div className="form-grid">
        <label>
          <span className="label">Venue</span>
          <select
            name="venue_id"
            defaultValue={project.venue_id ?? ""}
            onChange={(event) => {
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
            {...form.bind("hall_name")}
            name="hall_name"
            maxLength={120}
            placeholder="e.g. Sheikh Rashid Hall"
            className="input"
          />
          <FieldError error={form.errors.hall_name} />
        </label>
      </div>
      <div className="form-grid">
        <label>
          <span className="label">Address</span>
          <input
            {...form.bind("address")}
            name="address"
            maxLength={240}
            placeholder="e.g. Sheikh Zayed Rd, Dubai"
            className="input"
          />
          <FieldError error={form.errors.address} />
        </label>
        <label>
          <span className="label">City</span>
          <input
            {...form.bind("city")}
            name="city"
            maxLength={120}
            placeholder="e.g. Dubai"
            className="input"
          />
          <FieldError error={form.errors.city} />
        </label>
      </div>
      <label>
        <span className="label">Google Maps link</span>
        <input
          {...form.bind("gmap_url")}
          name="gmap_url"
          maxLength={500}
          placeholder="https://maps.google.com/… (optional)"
          className="input"
        />
        <FieldError error={form.errors.gmap_url} />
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
          {...form.bind("notes")}
          name="notes"
          rows={2}
          maxLength={500}
          placeholder="Anything the crew should know"
          className="input"
        />
        <FieldError error={form.errors.notes} />
      </label>

      {state?.error && !state.field && (
        <p className="text-sm text-red-700">{state.error}</p>
      )}
    </form>
  );
}