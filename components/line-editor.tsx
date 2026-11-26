"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { updateProjectLine, type FormState } from "@/app/pm/actions";
import { lineFormSchema } from "@/lib/forms";
import { useFormValidation } from "@/lib/use-form-validation";
import { useModalScrollLock } from "@/components/use-modal-scroll-lock";
import { pushReceipt } from "@/components/receipt";
import FieldError from "@/components/field-error";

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

  const form = useFormValidation(lineFormSchema, {
    quantity: String(line.quantity),
    notes: line.notes ?? "",
  });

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
        className="m-auto max-h-[85vh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-0 text-left whitespace-normal text-ink shadow-[0_16px_48px_rgba(16,17,20,0.16)] backdrop:bg-[#101114]/35"
      >
        <form
          action={formAction}
          onSubmit={(event) => {
            if (!form.valid()) event.preventDefault();
          }}
          className="p-5"
        >
          <h2 className="text-[15px] leading-5 font-semibold tracking-[-0.02em]">
            Edit {line.label}
          </h2>
          <input type="hidden" name="id" value={line.id} />
          <input type="hidden" name="project_id" value={line.project_id} />

          <div className="form-stack mt-4">
            <label>
              <span className="label">Quantity</span>
              <input
                {...form.bind("quantity")}
                name="quantity"
                type="number"
                min={1}
                max={10000}
                placeholder="e.g. 1"
                required
                className="input w-32"
              />
              <FieldError error={form.errors.quantity} />
              {line.subrent && (
                <span className="mt-1 block text-xs text-muted">
                  Sub-rented lines have no stock limit.
                </span>
              )}
            </label>
            <label>
              <span className="label">Notes</span>
              <textarea
                {...form.bind("notes")}
                name="notes"
                rows={2}
                maxLength={200}
                placeholder="Anything about this line"
                className="input"
              />
              <FieldError error={form.errors.notes} />
            </label>
          </div>

          {state?.error && !state.field && (
            <p className="mt-4 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">
              {state.error}
            </p>
          )}

          <div className="mt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={close}
              disabled={pending}
              className="btn-ghost"
            >
              Cancel
            </button>
            <button disabled={pending} className="btn-primary">
              Save
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}