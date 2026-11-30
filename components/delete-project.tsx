"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { deleteProject, type FormState } from "@/app/pm/actions";
import { useModalScrollLock } from "@/components/use-modal-scroll-lock";

// A centered Delete button at the bottom of the project; the modal asks
// for the exact job number before anything happens.
export default function DeleteProject({
  projectId,
  jobId,
}: {
  projectId: string;
  jobId: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { lock, unlock } = useModalScrollLock();
  const close = () => dialog.current?.close();
  const [confirm, setConfirm] = useState("");
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(deleteProject, undefined);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    el.addEventListener("close", unlock);
    return () => el.removeEventListener("close", unlock);
  }, [unlock]);

  return (
    <div className="flex justify-center py-4">
      <button
        type="button"
        onClick={() => {
          setConfirm("");
          lock();
          dialog.current?.showModal();
        }}
        className="btn-danger"
      >
        Delete project
      </button>

      <dialog
        ref={dialog}
        aria-label={`Delete ${jobId}`}
        onClick={(event) => {
          if (event.target === dialog.current) close();
        }}
        className="m-auto w-fit min-w-[min(20rem,calc(100vw-2rem))] max-w-[min(26rem,calc(100vw-2rem))] overscroll-contain rounded-2xl border border-line bg-white p-0 text-left whitespace-normal text-ink shadow-[0_16px_48px_rgba(16,17,20,0.16)] backdrop:bg-[#101114]/35"
      >
        <form action={formAction} className="p-5">
          <h2 className="text-[15px] leading-5 font-semibold tracking-[-0.02em]">
            Delete {jobId}?
          </h2>
          <p className="mt-1.5 text-[13px] leading-[19.5px] text-muted">
            Removes the project from every list, the calendar and all
            availability windows. Recorded scans stay in the Log. Gear still
            out blocks the delete.
          </p>

          <div className="mt-4">
            <input type="hidden" name="id" value={projectId} />
            <label>
              <span className="label">Type {jobId} to confirm</span>
              <input
                name="confirm"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                placeholder={jobId}
                className="input font-mono w-full"
                autoComplete="off"
              />
            </label>
          </div>

          {state?.error && (
            <p role="alert" className="mt-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">
              {state.error}
            </p>
          )}

          <div className="mt-4 flex items-center justify-between gap-3">
            <button type="button" onClick={close} className="btn-ghost">
              Cancel
            </button>
            <button
              disabled={pending || confirm !== jobId}
              className="btn-danger"
            >
              {pending ? "Deleting…" : "Delete project"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
