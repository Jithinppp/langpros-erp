"use client";

import { useActionState, useEffect } from "react";
import { pushTechReceipt } from "@/components/receipt";
import { assignTech, type FormState } from "@/app/pm/actions";
import { useEntityModal } from "@/components/entity-modal";
import SelectMenu from "@/components/select-menu";
import { Button } from "@/components/ui/button";

// Crew assignment runs inside the Crew card's Add modal: the dialog closes on
// success and the page refreshes in place, announcing the technician's name.
export default function AssignTechForm({
  projectId,
  techs,
}: {
  projectId: string;
  techs: { id: string; label: string }[];
}) {
  const { close, done } = useEntityModal();
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    assignTech,
    undefined,
  );

  useEffect(() => {
    if (state && !state.error) {
      pushTechReceipt(state.receipt ?? "Technician");
      done();
    }
  }, [state, done]);

  return (
    <form action={formAction} className="form-stack">
      <input type="hidden" name="project_id" value={projectId} />
      <div>
        <span className="label">Technician</span>
        <SelectMenu
          name="user_id"
          ariaLabel="Technician"
          defaultValue=""
          options={[
            { value: "", label: "— pick a technician —" },
            ...techs.map((tech) => ({ value: tech.id, label: tech.label })),
          ]}
        />
      </div>
      {state?.error && <p role="alert" className="text-sm text-negative">{state.error}</p>}
      <div className="form-actions">
        <Button variant="secondary" type="button" onClick={close} className="btn-ghost">
          Cancel
        </Button>
        <Button disabled={pending} className="btn-primary">
          {pending ? "Assigning…" : "Assign"}
        </Button>
      </div>
    </form>
  );
}
