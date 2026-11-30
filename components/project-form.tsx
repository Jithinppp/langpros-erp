"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { createProject, type FormState } from "@/app/pm/actions";
import { validateProjectDates, type ProjectDateErrors } from "@/lib/schedule";
import { useFormValidation } from "@/lib/use-form-validation";
import { projectFormSchema } from "@/lib/forms";
import ColorPicker from "@/components/color-picker";
import FieldError from "@/components/field-error";

// Dates validate as you pick them, text fields as you type — the same
// shared rules the server runs.
export default function ProjectForm({
  clients,
  types,
  venues,
}: {
  clients: { id: string; name: string }[];
  types: { id: string; name: string; code: string | null }[];
  venues: {
    id: string;
    name: string;
    address: string | null;
    gmap_url: string | null;
  }[];
}) {
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(createProject, undefined);

  const form = useFormValidation(projectFormSchema, {
    event_name: "",
    hall_name: "",
    address: "",
    city: "",
    gmap_url: "",
    notes: "",
    color: "",
  });

  const [dates, setDates] = useState({
    event_start_date: "",
    event_end_date: "",
    load_in_date: "",
    load_out_date: "",
  });
  const dateErrors = validateProjectDates(dates) as ProjectDateErrors;
  const setDate = (field: keyof typeof dates) => (value: string) =>
    setDates((prev) => ({ ...prev, [field]: value }));

  const invalid =
    Object.keys(dateErrors).length > 0 ||
    Object.keys(form.errors).length > 0;

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        // Live rules first; the server re-runs them anyway.
        if (!form.valid()) event.preventDefault();
      }}
      className="card form-stack"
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
        <input
          {...form.bind("event_name")}
          name="event_name"
          placeholder="e.g. Annual Gala 2026"
          className="input"
        />
        <FieldError error={form.errors.event_name} />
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
            onChange={(event) => setDate("event_start_date")(event.target.value)}
            aria-invalid={Boolean(dateErrors.event_start_date) || undefined}
            className="input"
          />
          <span className="mt-1 block text-xs text-muted">
            The first show day and its start time.
          </span>
          <FieldError error={dateErrors.event_start_date} />
        </label>
        <label>
          <span className="label">Event end</span>
          <input
            name="event_end_date"
            type="datetime-local"
            value={dates.event_end_date}
            onChange={(event) => setDate("event_end_date")(event.target.value)}
            aria-invalid={Boolean(dateErrors.event_end_date) || undefined}
            className="input"
          />
          <span className="mt-1 block text-xs text-muted">
            The last show day and end time — same as start for one-day shows.
          </span>
          <FieldError error={dateErrors.event_end_date} />
        </label>
      </div>

      <div className="form-grid">
        <label>
          <span className="label">Load-in</span>
          <input
            name="load_in_date"
            type="datetime-local"
            value={dates.load_in_date}
            onChange={(event) => setDate("load_in_date")(event.target.value)}
            aria-invalid={Boolean(dateErrors.load_in_date) || undefined}
            className="input"
          />
          <span className="mt-1 block text-xs text-muted">
            Gear goes into the venue, at this time — before the show.
          </span>
          <FieldError error={dateErrors.load_in_date} />
        </label>
        <label>
          <span className="label">Load-out</span>
          <input
            name="load_out_date"
            type="datetime-local"
            value={dates.load_out_date}
            onChange={(event) => setDate("load_out_date")(event.target.value)}
            aria-invalid={Boolean(dateErrors.load_out_date) || undefined}
            className="input"
          />
          <span className="mt-1 block text-xs text-muted">
            Gear comes out, at this time — after the show.
          </span>
          <FieldError error={dateErrors.load_out_date} />
        </label>
      </div>

      <div className="form-grid">
        <label>
          <span className="label">Venue</span>
          <select
            name="venue_id"
            onChange={(event) => {
              // Autofill from the venue record, only into still-empty fields.
              const venue = venues.find((v) => v.id === event.target.value);
              if (!venue) return;
              if (!form.values.address && venue.address) {
                form.set("address", venue.address);
              }
              if (!form.values.gmap_url && venue.gmap_url) {
                form.set("gmap_url", venue.gmap_url);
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
        </label>
        <label>
          <span className="label">Hall</span>
          <input {...form.bind("hall_name")} name="hall_name" placeholder="e.g. Sheikh Rashid Hall" className="input" />
          <FieldError error={form.errors.hall_name} />
        </label>
      </div>

      <div className="form-grid">
        <label>
          <span className="label">Address</span>
          <input {...form.bind("address")} name="address" placeholder="e.g. Sheikh Zayed Rd, Dubai" className="input" />
          <FieldError error={form.errors.address} />
        </label>
        <label>
          <span className="label">City</span>
          <input {...form.bind("city")} name="city" placeholder="e.g. Dubai" className="input" />
          <FieldError error={form.errors.city} />
        </label>
      </div>

      <label>
        <span className="label">Google Maps link</span>
        <input
          {...form.bind("gmap_url")}
          name="gmap_url"
          placeholder="https://maps.google.com/… (optional)"
          className="input"
        />
        <FieldError error={form.errors.gmap_url} />
      </label>

      <label>
        <span className="label">Notes</span>
        <textarea {...form.bind("notes")} name="notes" rows={2} placeholder="Anything the crew should know" className="input" />
        <FieldError error={form.errors.notes} />
      </label>

      {state?.error && !state.field && (
        <p role="alert" className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {state.error}
        </p>
      )}

      <div className="form-actions">
        <Link href="/pm" className="btn-ghost">
          Cancel
        </Link>
        <button
          disabled={pending || invalid}
          className="btn-primary"
        >
          {pending ? "Saving…" : "Create project"}
        </button>
      </div>
    </form>
  );
}
