"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useActionState } from "react";
import {
  createVenue,
  updateVenue,
  type FormState,
} from "@/app/pm/actions";
import { venueFormSchema } from "@/lib/forms";
import { useFormValidation } from "@/lib/use-form-validation";
import FieldError from "@/components/field-error";
import { useCloseOnSaved, useEntityModal } from "@/components/entity-modal";
import type { Venue } from "@/lib/types";
import { Button } from "@/components/ui/button";

// Venue form for both the Add modal and the detail modal's edit mode.
export default function VenueFields({ venue }: { venue?: Venue }) {
  const { close } = useEntityModal();
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(venue ? updateVenue : createVenue, undefined);
  const form = useFormValidation(venueFormSchema, {
    name: venue?.name ?? "",
    address: venue?.address ?? "",
    gmap_url: venue?.gmap_url ?? "",
    contact: venue?.contact ?? "",
    phone: venue?.phone ?? "",
    notes: venue?.notes ?? "",
  });

  const receipt = `Saved ${form.values.name}`;
  useCloseOnSaved(state, receipt);

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!form.valid()) event.preventDefault();
      }}
      className="form-stack"
    >
      {venue && <input type="hidden" name="id" value={venue.id} />}

      <div className="form-grid">
        <label>
          <span className="label">Name</span>
          <Input {...form.bind("name")} name="name" maxLength={120} placeholder="e.g. Coca-Cola Arena" className="input" />
          <FieldError error={form.errors.name} />
        </label>
        <label>
          <span className="label">Address</span>
          <Input {...form.bind("address")} name="address" maxLength={240} placeholder="e.g. Sheikh Zayed Rd, Dubai" className="input" />
          <FieldError error={form.errors.address} />
        </label>
      </div>

      <label>
        <span className="label">Google Maps link</span>
        <Input
          {...form.bind("gmap_url")}
          name="gmap_url"
          maxLength={500}
          placeholder="https://maps.google.com/…"
          className="input"
        />
        <FieldError error={form.errors.gmap_url} />
      </label>

      <div className="form-grid">
        <label>
          <span className="label">Venue contact</span>
          <Input {...form.bind("contact")} name="contact" maxLength={120} placeholder="e.g. Ahmed Khan" className="input" />
          <FieldError error={form.errors.contact} />
        </label>
        <label>
          <span className="label">Phone</span>
          <Input {...form.bind("phone")} name="phone" maxLength={60} placeholder="e.g. +971 50 123 4567" className="input" />
          <FieldError error={form.errors.phone} />
        </label>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex items-center gap-2 rounded-lg border border-line bg-page px-3 py-2.5 text-sm text-ink">
          <input
            type="checkbox"
            name="passes_required"
            defaultChecked={venue?.passes_required ?? false}
            className="accent-brand"
          />
          Access passes required
        </label>
        <label className="flex items-center gap-2 rounded-lg border border-line bg-page px-3 py-2.5 text-sm text-ink">
          <input
            type="checkbox"
            name="ppe_required"
            defaultChecked={venue?.ppe_required ?? false}
            className="accent-brand"
          />
          Safety PPE required
        </label>
      </div>

      <label>
        <span className="label">Notes</span>
        <Textarea
          {...form.bind("notes")}
          name="notes"
          rows={2}
          maxLength={500}
          placeholder="Dock access, parking, power…"
          className="input"
        />
        <FieldError error={form.errors.notes} />
      </label>

      {state?.error && !state.field && (
        <p role="alert" className="text-sm text-negative">{state.error}</p>
      )}

      <div className="form-actions">
        <Button variant="secondary" type="button" onClick={close} className="btn-ghost">
          Cancel
        </Button>
        <Button
          disabled={pending || Object.keys(form.errors).length > 0}
          className="btn-primary"
        >
          {pending ? "Saving…" : venue ? "Save venue" : "Add venue"}
        </Button>
      </div>
    </form>
  );
}
