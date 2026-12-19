"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useActionState, useState } from "react";
import {
  createClient,
  updateClient,
  type FormState,
} from "@/app/pm/actions";
import { clientFormSchema } from "@/lib/forms";
import { useFormValidation } from "@/lib/use-form-validation";
import ContactRows from "@/components/contact-rows";
import FieldError from "@/components/field-error";
import { useCloseOnSaved, useEntityModal } from "@/components/entity-modal";
import type { Client } from "@/lib/types";
import { Button } from "@/components/ui/button";

// Client form for both the Add modal and the detail modal's edit mode.
export default function ClientFields({ client }: { client?: Client }) {
  const { close } = useEntityModal();
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(client ? updateClient : createClient, undefined);
  const form = useFormValidation(clientFormSchema, {
    name: client?.name ?? "",
    email: client?.email ?? "",
    website: client?.website ?? "",
    notes: client?.notes ?? "",
  });
  const [contacts, setContacts] = useState<{ name: string; phone: string }[]>(
    (client?.contacts ?? []).map((row) => ({
      name: row.name ?? "",
      phone: row.phone ?? "",
    })),
  );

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
      {client && <input type="hidden" name="id" value={client.id} />}
      <input type="hidden" name="contacts" value={JSON.stringify(contacts)} />

      <div className="form-grid">
        <label>
          <span className="label">Name</span>
          <Input {...form.bind("name")} name="name" maxLength={120} placeholder="e.g. Emirates Live" className="input" />
          <FieldError error={form.errors.name} />
        </label>
        <label>
          <span className="label">Email</span>
          <Input
            {...form.bind("email")}
            name="email"
            type="email"
            maxLength={160}
            placeholder="name@client.com"
            className="input"
          />
          <FieldError error={form.errors.email} />
        </label>
      </div>

      <label>
        <span className="label">Website</span>
        <Input
          {...form.bind("website")}
          name="website"
          maxLength={240}
          placeholder="https://…"
          className="input"
        />
        <FieldError error={form.errors.website} />
      </label>

      <ContactRows value={contacts} onChange={setContacts} />

      <label>
        <span className="label">Notes</span>
        <Textarea {...form.bind("notes")} name="notes" rows={2} maxLength={500} placeholder="Billing contact, payment terms…" className="input" />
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
          {pending
            ? "Saving…"
            : client
              ? "Save client"
              : "Add client"}
        </Button>
      </div>
    </form>
  );
}
