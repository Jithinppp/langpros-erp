"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient, type FormState } from "@/app/pm/actions";
import { clientFormSchema } from "@/lib/forms";
import { useFormValidation } from "@/lib/use-form-validation";
import FieldError from "@/components/field-error";

// Add client: the error sits under the field, the form keeps its values.
export default function ClientForm() {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(createClient, undefined);
  const form = useFormValidation(clientFormSchema, {
    name: "",
    contact: "",
    phones: "",
    email: "",
    website: "",
    notes: "",
  });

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
      <div className="form-grid">
        <label>
          <span className="label">Name</span>
          <input {...form.bind("name")} name="name" maxLength={120} className="input" />
          <FieldError error={form.errors.name} />
        </label>
        <label>
          <span className="label">Contact</span>
          <input {...form.bind("contact")} name="contact" maxLength={120} className="input" />
          <FieldError error={form.errors.contact} />
        </label>
      </div>
      <div className="form-grid">
        <label>
          <span className="label">Phone numbers</span>
          <textarea
            {...form.bind("phones")}
            name="phones"
            rows={2}
            maxLength={500}
            placeholder="One per line"
            className="input"
          />
          <FieldError error={form.errors.phones} />
        </label>
        <div className="space-y-4">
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
        </div>
      </div>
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
          {pending ? "Adding…" : "Add client"}
        </button>
      </div>
      {state?.error && !state.field && (
        <p className="text-sm text-red-700">{state.error}</p>
      )}
    </form>
  );
}
