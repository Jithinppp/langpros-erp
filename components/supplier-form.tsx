"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupplier, type SupplierFormState } from "@/app/inv/suppliers/actions";
import { supplierFormSchema } from "@/lib/suppliers";
import { useFormValidation } from "@/lib/use-form-validation";
import ContactRows from "@/components/contact-rows";
import FieldError from "@/components/field-error";

// Add supplier: contact rows with roles, website, and live validation.
export default function SupplierForm() {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<
    SupplierFormState,
    FormData
  >(createSupplier, undefined);
  const form = useFormValidation(supplierFormSchema, {
    name: "",
    email: "",
    website: "",
    notes: "",
  });
  const [contacts, setContacts] = useState<
    { name: string; phone: string; role?: string }[]
  >([]);

  useEffect(() => {
    if (state && !state.error) router.refresh();
  }, [state, router]);

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!form.valid()) event.preventDefault();
      }}
      className="form-stack"
    >
      <input
        type="hidden"
        name="contacts"
        value={JSON.stringify(contacts)}
      />

      <div className="form-grid">
        <label>
          <span className="label">Name</span>
          <input {...form.bind("name")} name="name" maxLength={120} className="input" />
          <FieldError error={form.errors.name} />
        </label>
        <label>
          <span className="label">Email</span>
          <input
            {...form.bind("email")}
            name="email"
            type="email"
            maxLength={160}
            className="input"
          />
          <FieldError error={form.errors.email} />
        </label>
      </div>

      <label>
        <span className="label">Website</span>
        <input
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
        <textarea {...form.bind("notes")} name="notes" rows={2} maxLength={500} className="input" />
        <FieldError error={form.errors.notes} />
      </label>

      <div className="form-actions">
        <button
          disabled={pending || Object.keys(form.errors).length > 0}
          className="btn-primary"
        >
          {pending ? "Adding…" : "Add supplier"}
        </button>
      </div>

      {state?.error && !state.field && (
        <p className="text-sm text-red-700">{state.error}</p>
      )}
    </form>
  );
}
