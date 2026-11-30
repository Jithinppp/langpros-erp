"use client";

import { useActionState } from "react";
import { createCase, updateCase } from "@/app/inv/cases/actions";
import { useCloseOnSaved, useEntityModal } from "@/components/entity-modal";
import type { UnitCase } from "@/lib/types";

type LocationOption = { id: string; name: string };

type CaseFormState = { error?: string; field?: string } | undefined;

// Flight case form for both the Add modal and the detail modal's edit mode.
// Creating redirects to the case page so the fill-by-model flow is next.
export default function CaseFields({
  unitCase,
  locations = [],
}: {
  unitCase?: UnitCase;
  locations?: LocationOption[];
}) {
  const { close } = useEntityModal();
  const [state, formAction, pending] = useActionState<
    CaseFormState,
    FormData
  >(unitCase ? updateCase : createCase, undefined);

  useCloseOnSaved(state, "Case saved");

  return (
    <form
      action={formAction}
      className="form-stack"
    >
      {unitCase && <input type="hidden" name="id" value={unitCase.id} />}

      <label>
        <span className="label">Name</span>
        <input
          name="name"
          defaultValue={unitCase?.name ?? ""}
          required
          maxLength={120}
          placeholder="e.g. Rack 1"
          className="input"
        />
        {state?.error && !state.field && (
          <p role="alert" className="mt-1 text-xs text-red-700">{state.error}</p>
        )}
      </label>

      <label>
        <span className="label">Notes</span>
        <input
          name="notes"
          defaultValue={unitCase?.notes ?? ""}
          maxLength={240}
          placeholder="Lock number, wheels, anything odd"
          className="input"
        />
      </label>

      <label>
        <span className="label">Location</span>
        <select
          name="location_id"
          defaultValue={unitCase?.location_id ?? ""}
          className="input select"
        >
          <option value="">— none —</option>
          {locations.map((location) => (
            <option key={location.id} value={location.id}>
              {location.name}
            </option>
          ))}
        </select>
      </label>

      {!unitCase && (
        <p className="muted text-[12.5px]">
          The case code (FLC-00001) is assigned automatically.
        </p>
      )}

      <div className="form-actions">
        <button type="button" onClick={close} className="btn-ghost">
          Cancel
        </button>
        <button disabled={pending} className="btn-primary">
          {pending
            ? "Saving…"
            : unitCase
              ? "Save case"
              : "Create case"}
        </button>
      </div>
    </form>
  );
}
