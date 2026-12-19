"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { updateProjectLine, type FormState } from "@/app/pm/actions";
import { useModalScrollLock } from "@/components/use-modal-scroll-lock";
import { pushReceipt } from "@/components/receipt";
import { Button } from "@/components/ui/button";

// Edit a count line's quantity and notes (bulk stock, unit models and
// sub-rented lines). Kits and individual items never get the pencil — the
// server still refuses a quantity other than one, whoever asks.
export default function LineEditor({
  line,
}: {
  line: {
    id: string;
    project_id: string;
    label: string;
    quantity: number;
    notes: string | null;
    subrent: boolean;
  };
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const { lock, unlock } = useModalScrollLock();
  const close = () => dialog.current?.close();
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(updateProjectLine, undefined);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    el.addEventListener("close", unlock);
    return () => el.removeEventListener("close", unlock);
  }, [unlock]);

  const receipt = `Updated ${line.label}`;
  useEffect(() => {
    if (state && !state.error) {
      pushReceipt(receipt);
      close();
      router.refresh();
    }
  }, [state, router, receipt]);

  return (
    <>
      <button
        type="button"
        title="Edit line"
        aria-label={`Edit ${line.label}`}
        onClick={() => {
          lock();
          dialog.current?.showModal();
        }}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-brand"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="h-4 w-4"
        >
          <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3Z" />
        </svg>
      </button>

      <dialog
        ref={dialog}
        aria-label={`Edit ${line.label}`}
        onClick={(event) => {
          if (event.target === dialog.current) close();
        }}
        className="m-auto max-h-[85vh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-[28px] bg-white p-0 text-left whitespace-normal text-ink shadow-[0_12px_40px_rgba(0,0,0,0.12)] backdrop:bg-ink/35"
      >
        <form action={formAction} className="p-5">
          <h2 className="card-title">
            Edit {line.label}
          </h2>
          <input type="hidden" name="id" value={line.id} />
          <input type="hidden" name="project_id" value={line.project_id} />

          <div className="form-stack mt-4">
            <label>
              <span className="label">Quantity</span>
              <Input
                name="quantity"
                type="number"
                min={1}
                max={10000}
                defaultValue={line.quantity}
                placeholder="e.g. 1"
                required
                className="input w-32"
              />
              {state?.field === "quantity" && (
                <p role="alert" className="mt-1 text-xs text-negative">{state.error}</p>
              )}
              {line.subrent && (
                <span className="mt-1 block text-xs text-muted">
                  Sub-rented lines have no stock limit.
                </span>
              )}
            </label>
            <label>
              <span className="label">Notes</span>
              <Textarea
                name="notes"
                rows={2}
                maxLength={200}
                defaultValue={line.notes ?? ""}
                placeholder="Anything about this line"
                className="input"
              />
            </label>
          </div>

          {state?.error && !state.field && (
            <p role="alert" className="mt-4 rounded-lg border border-negative/15 bg-negative-soft px-3 py-2 text-sm text-negative">
              {state.error}
            </p>
          )}

          <div className="form-actions">
            <Button variant="secondary" type="button" onClick={close} className="btn-ghost">
              Cancel
            </Button>
            <Button disabled={pending} className="btn-primary">
              {pending ? "Saving…" : "Save line"}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
