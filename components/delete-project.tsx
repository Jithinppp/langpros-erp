"use client";

import { useActionState, useState } from "react";
import { deleteProject, type FormState } from "@/app/pm/actions";

// The danger card at the very bottom of a project: delete only unlocks
// when the job number is typed exactly, and gear still out blocks it.
export default function DeleteProject({
  projectId,
  jobId,
}: {
  projectId: string;
  jobId: string;
}) {
  const [confirm, setConfirm] = useState("");
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(deleteProject, undefined);

  return (
    <section className="card border-[#f4c7c3]">
      <h2 className="card-title">Delete project</h2>
      <p className="muted mt-2 text-[13px]">
        Removes the project from every list, the calendar and all
        availability windows. Recorded scans stay in the Log. This only
        works once every unit and item is checked back in.
      </p>

      <form action={formAction} className="mt-4 flex flex-wrap items-end gap-3">
        <input type="hidden" name="id" value={projectId} />
        <label>
          <span className="label">Type {jobId} to confirm</span>
          <input
            name="confirm"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            placeholder={jobId}
            className="input font-mono w-56"
            autoComplete="off"
          />
        </label>
        <button
          disabled={pending || confirm !== jobId}
          className="btn-danger"
        >
          {pending ? "Deleting…" : "Delete this project"}
        </button>
      </form>

      {state?.error && (
        <p className="mt-3 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {state.error}
        </p>
      )}
    </section>
  );
}
