"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useActionState, useState } from "react";
import Link from "next/link";
import { createProject, type FormState } from "@/app/pm/actions";
import {
  projectDateBounds,
  validateProjectDates,
  type ProjectDateErrors,
} from "@/lib/schedule";
import { useFormValidation } from "@/lib/use-form-validation";
import { projectFormSchema } from "@/lib/forms";
import ColorPicker from "@/components/color-picker";
import { useAreaHref } from "@/components/use-area-href";
import DateField from "@/components/date-field";
import SelectMenu from "@/components/select-menu";
import FieldError from "@/components/field-error";
import { Button } from "@/components/ui/button";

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
  const areaLink = useAreaHref();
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
  const bounds = projectDateBounds(dates);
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
        <div>
          <span className="label">Client</span>
          <SelectMenu
            name="client_id"
            ariaLabel="Client"
            defaultValue=""
            options={[
              { value: "", label: "— none —" },
              ...clients.map((client) => ({
                value: client.id,
                label: client.name,
              })),
            ]}
          />
        </div>
        <div>
          <span className="label">Type</span>
          <SelectMenu
            name="project_type_id"
            ariaLabel="Type"
            defaultValue=""
            options={[
              { value: "", label: "— none —" },
              ...types.map((type) => ({
                value: type.id,
                label: `${type.name}${type.code ? ` (${type.code})` : ""}`,
              })),
            ]}
          />
        </div>
      </div>

      <label>
        <span className="label">Event name</span>
        <Input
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
          <DateField
            name="event_start_date"
            type="datetime-local"
            value={dates.event_start_date}
            onChange={setDate("event_start_date")}
            minDate={bounds.event_start_date.minDate}
            maxDate={bounds.event_start_date.maxDate}
            ariaInvalid={Boolean(dateErrors.event_start_date)}
          />
          <span className="mt-1 block text-xs text-muted">
            The first show day and its start time.
          </span>
          <FieldError error={dateErrors.event_start_date} />
        </label>
        <label>
          <span className="label">Event end</span>
          <DateField
            name="event_end_date"
            type="datetime-local"
            value={dates.event_end_date}
            onChange={setDate("event_end_date")}
            minDate={bounds.event_end_date.minDate}
            maxDate={bounds.event_end_date.maxDate}
            ariaInvalid={Boolean(dateErrors.event_end_date)}
          />
          <span className="mt-1 block text-xs text-muted">
            The last show day and end time, same as start for one-day shows.
          </span>
          <FieldError error={dateErrors.event_end_date} />
        </label>
      </div>

      <div className="form-grid">
        <label>
          <span className="label">Load-in</span>
          <DateField
            name="load_in_date"
            type="datetime-local"
            value={dates.load_in_date}
            onChange={setDate("load_in_date")}
            minDate={bounds.load_in_date.minDate}
            maxDate={bounds.load_in_date.maxDate}
            ariaInvalid={Boolean(dateErrors.load_in_date)}
          />
          <span className="mt-1 block text-xs text-muted">
            Gear goes into the venue at this time, before the show.
          </span>
          <FieldError error={dateErrors.load_in_date} />
        </label>
        <label>
          <span className="label">Load-out</span>
          <DateField
            name="load_out_date"
            type="datetime-local"
            value={dates.load_out_date}
            onChange={setDate("load_out_date")}
            minDate={bounds.load_out_date.minDate}
            maxDate={bounds.load_out_date.maxDate}
            ariaInvalid={Boolean(dateErrors.load_out_date)}
          />
          <span className="mt-1 block text-xs text-muted">
            Gear comes out at this time, after the show.
          </span>
          <FieldError error={dateErrors.load_out_date} />
        </label>
      </div>

      <div className="form-grid">
        <div>
          <span className="label">Venue</span>
          <SelectMenu
            name="venue_id"
            ariaLabel="Venue"
            defaultValue=""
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
            options={[
              { value: "", label: "— none —" },
              ...venues.map((venue) => ({
                value: venue.id,
                label: venue.name,
              })),
            ]}
          />
        </div>
        <label>
          <span className="label">Hall</span>
          <Input {...form.bind("hall_name")} name="hall_name" placeholder="e.g. Sheikh Rashid Hall" className="input" />
          <FieldError error={form.errors.hall_name} />
        </label>
      </div>

      <div className="form-grid">
        <label>
          <span className="label">Address</span>
          <Input {...form.bind("address")} name="address" placeholder="e.g. Sheikh Zayed Rd, Dubai" className="input" />
          <FieldError error={form.errors.address} />
        </label>
        <label>
          <span className="label">City</span>
          <Input {...form.bind("city")} name="city" placeholder="e.g. Dubai" className="input" />
          <FieldError error={form.errors.city} />
        </label>
      </div>

      <label>
        <span className="label">Google Maps link</span>
        <Input
          {...form.bind("gmap_url")}
          name="gmap_url"
          placeholder="https://maps.google.com/… (optional)"
          className="input"
        />
        <FieldError error={form.errors.gmap_url} />
      </label>

      <label>
        <span className="label">Notes</span>
        <Textarea {...form.bind("notes")} name="notes" rows={2} placeholder="Anything the crew should know" className="input" />
        <FieldError error={form.errors.notes} />
      </label>

      {state?.error && !state.field && (
        <p role="alert" className="rounded-lg border border-negative/15 bg-negative-soft px-4 py-3 text-sm text-negative">
          {state.error}
        </p>
      )}

      <div className="form-actions">
        <Link href={areaLink("/pm")} className="btn-ghost">
          Cancel
        </Link>
        <Button
          disabled={pending || invalid}>
          {pending ? "Saving…" : "Create project"}
        </Button>
      </div>
    </form>
  );
}
