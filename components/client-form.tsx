"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient, type FormState } from "@/app/pm/actions";

// Add client: the error sits under the field, the form keeps its values.
export default function ClientForm() {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(createClient, undefined);

  useEffect(() => {
    if (state && !state.error) router.refresh();
  }, [state, router]);

  return (
    <form action={formAction} className="form-stack">
      <div className="form-grid">
        <label>
          <span className="label">Name</span>
          <input name="name" required maxLength={120} className="input" />
          {state?.field === "name" && (
            <p className="mt-1 text-xs text-red-700">{state.error}</p>
          )}
        </label>
        <label>
          <span className="label">Contact</span>
          <input name="contact" maxLength={120} className="input" />
        </label>
      </div>
      <div className="form-grid">
        <label>
          <span className="label">Phone numbers</span>
          <textarea
            name="phones"
            rows={2}
            maxLength={500}
            placeholder="One per line"
            className="input"
          />
        </label>
        <div className="space-y-4">
          <label>
            <span className="label">Email</span>
            <input name="email" type="email" maxLength={160} className="input" />
          </label>
          <label>
            <span className="label">Website</span>
            <input
              name="website"
              maxLength={240}
              placeholder="https://…"
              className="input"
            />
          </label>
        </div>
      </div>
      <label>
        <span className="label">Notes</span>
        <textarea name="notes" rows={2} maxLength={500} className="input" />
      </label>
      <div className="form-actions">
        <button disabled={pending} className="btn-primary">
          {pending ? "Adding…" : "Add client"}
        </button>
      </div>
      {state?.error && !state.field && (
        <p className="text-sm text-red-700">{state.error}</p>
      )}
    </form>
  );
}
