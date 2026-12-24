"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useActionState, useState } from "react";
import { updateProject, type FormState } from "@/app/pm/actions";
import ColorPicker from "@/components/color-picker";
import DateField from "@/components/date-field";
import SelectMenu from "@/components/select-menu";
import { Button } from "@/components/ui/button";
import {
  projectDateBounds,
  validateProjectDates,
  type ProjectDateErrors,
} from "@/lib/schedule";

function FieldError({
  state,
  field,
  error,
}: {
  state: FormState;
  field: string;
  error?: string;
}) {
  const message = error ?? (state?.field === field ? state.error : null);
  if (!message) return null;
  return <p role="alert" className="mt-1 text-xs text-negative">{message}</p>;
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
  // Address, map and dates stay locally controlled so picking a venue can
  // autofill the address and each date field can limit the others.
  const [address, setAddress] = useState(project.address ?? "");
  const [gmap, setGmap] = useState(project.gmap_url ?? "");
  const [dates, setDates] = useState({
    event_start_date: project.event_start_date?.slice(0, 16) ?? "",
    event_end_date: project.event_end_date?.slice(0, 16) ?? "",
    load_in_date: project.load_in_date?.slice(0, 16) ?? "",
    load_out_date: project.load_out_date?.slice(0, 16) ?? "",
  });
  const dateErrors = validateProjectDates(dates) as ProjectDateErrors;
  const bounds = projectDateBounds(dates);
  const setDate = (field: keyof typeof dates) => (value: string) =>
    setDates((prev) => ({ ...prev, [field]: value }));

  return (
    <form action={formAction} className="form-stack">
      <input type="hidden" name="id" value={project.id} />
      <div className="form-grid">
        <label>
          <span className="label">Event name</span>
          <Input
            name="event_name"
            defaultValue={project.event_name ?? ""}
            maxLength={160}
            placeholder="e.g. Annual Gala 2026"
            className="input"
          />
        </label>
        <div>
          <span className="label">Client</span>
          <SelectMenu
            name="client_id"
            ariaLabel="Client"
            defaultValue={project.client_id ?? ""}
            options={[
              { value: "", label: "— none —" },
              ...clients.map((client) => ({
                value: client.id,
                label: client.name,
              })),
            ]}
          />
        </div>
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
            ariaInvalid={
              Boolean(dateErrors.event_start_date) || state?.field === "event_start_date"
            }
          />
          <span className="mt-1 block text-xs text-muted">
            The first show day and its start time.
          </span>
          <FieldError
            state={state}
            field="event_start_date"
            error={dateErrors.event_start_date}
          />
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
            ariaInvalid={
              Boolean(dateErrors.event_end_date) || state?.field === "event_end_date"
            }
          />
          <span className="mt-1 block text-xs text-muted">
            The last show day and end time, same as start for one-day shows.
          </span>
          <FieldError
            state={state}
            field="event_end_date"
            error={dateErrors.event_end_date}
          />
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
            ariaInvalid={
              Boolean(dateErrors.load_in_date) || state?.field === "load_in_date"
            }
          />
          <span className="mt-1 block text-xs text-muted">
            Gear goes into the venue at this time, before the show.
          </span>
          <FieldError
            state={state}
            field="load_in_date"
            error={dateErrors.load_in_date}
          />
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
            ariaInvalid={
              Boolean(dateErrors.load_out_date) || state?.field === "load_out_date"
            }
          />
          <span className="mt-1 block text-xs text-muted">
            Gear comes out at this time, after the show.
          </span>
          <FieldError
            state={state}
            field="load_out_date"
            error={dateErrors.load_out_date}
          />
        </label>
      </div>
      <div className="form-grid">
        <div>
          <span className="label">Venue</span>
          <SelectMenu
            name="venue_id"
            ariaLabel="Venue"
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
            options={[
              { value: "", label: "— none —" },
              ...venues.map((venue) => ({
                value: venue.id,
                label: venue.name,
              })),
            ]}
          />
          <span className="mt-1 block text-xs text-muted">
            Picking a venue fills its address and map link when empty.
          </span>
        </div>
        <label>
          <span className="label">Hall</span>
          <Input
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
          <Input
            name="address"
            defaultValue={project.address ?? ""}
            maxLength={240}
            placeholder="e.g. Sheikh Zayed Rd, Dubai"
            className="input"
          />
        </label>
        <label>
          <span className="label">City</span>
          <Input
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
        <Input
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
        <Textarea
          name="notes"
          rows={2}
          maxLength={500}
          defaultValue={project.notes ?? ""}
          placeholder="Anything the crew should know"
          className="input"
        />
      </label>

      {state?.error && !state.field && (
        <p role="alert" className="text-sm text-negative">{state.error}</p>
      )}

      <div className="form-actions justify-end">
        <Button disabled={pending || Object.keys(dateErrors).length > 0}>
          {pending ? "Saving…" : "Save details"}
        </Button>
      </div>
    </form>
  );
}
