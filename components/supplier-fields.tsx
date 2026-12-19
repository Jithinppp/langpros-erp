"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useActionState, useState } from "react";
import {
  createSupplier,
  updateSupplier,
  type SupplierFormState,
} from "@/app/inv/suppliers/actions";
import { supplierFormSchema } from "@/lib/suppliers";
import { useFormValidation } from "@/lib/use-form-validation";
import ContactRows from "@/components/contact-rows";
import FieldError from "@/components/field-error";
import { useCloseOnSaved, useEntityModal } from "@/components/entity-modal";
import type { Supplier } from "@/lib/types";
import { Button } from "@/components/ui/button";

// Supplier form for both the Add modal and the detail modal's edit mode.
export default function SupplierFields({ supplier }: { supplier?: Supplier }) {
  const { close } = useEntityModal();
  const [state, formAction, pending] = useActionState<
    SupplierFormState,
    FormData
  >(supplier ? updateSupplier : createSupplier, undefined);
  const form = useFormValidation(supplierFormSchema, {
    name: supplier?.name ?? "",
    email: supplier?.email ?? "",
    website: supplier?.website ?? "",
    notes: supplier?.notes ?? "",
  });
  const [contacts, setContacts] = useState<
    { name: string; phone: string; role?: string }[]
  >(
    (supplier?.contacts ?? []).map((row) => ({
      name: row.name ?? "",
      phone: row.phone ?? "",
      role: row.role ?? "",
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
      {supplier && <input type="hidden" name="id" value={supplier.id} />}
      <input type="hidden" name="contacts" value={JSON.stringify(contacts)} />

      <div className="form-grid">
        <label>
          <span className="label">Name</span>
          <Input {...form.bind("name")} name="name" maxLength={120} placeholder="e.g. GSL Rentals" className="input" />
          <FieldError error={form.errors.name} />
        </label>
        <label>
          <span className="label">Email</span>
          <Input
            {...form.bind("email")}
            name="email"
            type="email"
            maxLength={160}
            placeholder="name@supplier.com"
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

      <ContactRows value={contacts} onChange={setContacts} withRole />

      <label>
        <span className="label">Notes</span>
        <Textarea {...form.bind("notes")} name="notes" rows={2} maxLength={500} placeholder="Payment terms, delivery days…" className="input" />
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
            : supplier
              ? "Save supplier"
              : "Add supplier"}
        </Button>
      </div>
    </form>
  );
}
