"use client";

import { Input } from "@/components/ui/input";
import { useActionState } from "react";
import { createCase, updateCase } from "@/app/inv/cases/actions";
import { useCloseOnSaved, useEntityModal } from "@/components/entity-modal";
import SelectMenu from "@/components/select-menu";
import type { UnitCase } from "@/lib/types";
import { Button } from "@/components/ui/button";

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
        <Input
          name="name"
          defaultValue={unitCase?.name ?? ""}
          required
          maxLength={120}
          placeholder="e.g. Rack 1"
          className="input"
        />
        {state?.error && !state.field && (
          <p role="alert" className="mt-1 text-xs text-negative">{state.error}</p>
        )}
      </label>

      <label>
        <span className="label">Notes</span>
        <Input
          name="notes"
          defaultValue={unitCase?.notes ?? ""}
          maxLength={240}
          placeholder="Lock number, wheels, anything odd"
          className="input"
        />
      </label>

      <div>
        <span className="label">Location</span>
        <SelectMenu
          name="location_id"
          ariaLabel="Location"
          defaultValue={unitCase?.location_id ?? ""}
          options={[
            { value: "", label: "— none —" },
            ...locations.map((location) => ({
              value: location.id,
              label: location.name,
            })),
          ]}
        />
      </div>

      {!unitCase && (
        <p className="muted text-[13px]">
          The case code (FLC-00001) is assigned automatically.
        </p>
      )}

      <div className="form-actions">
        <Button variant="secondary" type="button" onClick={close} className="btn-ghost">
          Cancel
        </Button>
        <Button disabled={pending} className="btn-primary">
          {pending
            ? "Saving…"
            : unitCase
              ? "Save case"
              : "Create case"}
        </Button>
      </div>
    </form>
  );
}
