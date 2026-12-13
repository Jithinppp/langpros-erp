"use client";

import { useActionState, useEffect } from "react";
import { pushTechReceipt } from "@/components/receipt";
import { assignTech, type FormState } from "@/app/pm/actions";
import { useEntityModal } from "@/components/entity-modal";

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
      <label>
        <span className="label">Technician</span>
        <select name="user_id" required defaultValue="" className="input select">
          <option value="">— pick a technician —</option>
          {techs.map((tech) => (
            <option key={tech.id} value={tech.id}>
              {tech.label}
            </option>
          ))}
        </select>
      </label>
      {state?.error && <p role="alert" className="text-sm text-negative">{state.error}</p>}
      <div className="form-actions">
        <button type="button" onClick={close} className="btn-ghost">
          Cancel
        </button>
        <button disabled={pending} className="btn-primary">
          {pending ? "Assigning…" : "Assign"}
        </button>
      </div>
    </form>
  );
}
