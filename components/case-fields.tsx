"use client";

import { useActionState } from "react";
import { createCase, updateCase } from "@/app/inv/cases/actions";
import { useFormValidation } from "@/lib/use-form-validation";
import { z } from "zod";
import { useCloseOnSaved, useEntityModal } from "@/components/entity-modal";
import FieldError from "@/components/field-error";
import type { UnitCase } from "@/lib/types";

const caseFormSchema = z.object({
  name: z.string().trim().min(1, "Give the case a name.").max(120, "Keep the name under 120 characters."),
  notes: z.string().trim().max(240, "Keep the notes under 240 characters."),
});

type CaseFormState = { error?: string; field?: string } | undefined;

// Flight case form for both the Add modal and the detail modal's edit mode.
// Creating redirects to the case page so the fill-by-model flow is next.
export default function CaseFields({ unitCase }: { unitCase?: UnitCase }) {
  const { close } = useEntityModal();
  const [state, formAction, pending] = useActionState<
    CaseFormState,
    FormData
  >(unitCase ? updateCase : createCase, undefined);
  const form = useFormValidation(caseFormSchema, {
    name: unitCase?.name ?? "",
    notes: unitCase?.notes ?? "",
  });

  useCloseOnSaved(state, "Case saved");

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!form.valid()) event.preventDefault();
      }}
      className="form-stack"
    >
      {unitCase && <input type="hidden" name="id" value={unitCase.id} />}

      <label>
        <span className="label">Name</span>
        <input
          {...form.bind("name")}
          name="name"
          required
          maxLength={120}
          placeholder="e.g. Rack 1"
          className="input"
        />
        <FieldError error={form.errors.name} />
      </label>

      <label>
        <span className="label">Notes</span>
        <input
          {...form.bind("notes")}
          name="notes"
          maxLength={240}
          placeholder="Lock number, wheels, anything odd"
          className="input"
        />
        <FieldError error={form.errors.notes} />
      </label>

      {!unitCase && (
        <p className="muted text-[12.5px]">
          The case code (FLC-00001) is assigned automatically.
        </p>
      )}

      {state?.error && !state.field && (
        <p className="mt-1 text-xs text-red-700">{state.error}</p>
      )}

      <div className="form-actions">
        <button type="button" onClick={close} className="btn-ghost">
          Cancel
        </button>
        <button disabled={pending} className="btn-primary">
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}