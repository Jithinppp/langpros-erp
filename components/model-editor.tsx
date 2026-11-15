"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { updateModel, type ModelFormState } from "@/app/inv/catalog/actions";
import ModelFields from "@/components/model-fields";
import { useModalScrollLock } from "@/components/use-modal-scroll-lock";
import type { Model } from "@/lib/types";

// Edit opens straight from the table: the row data is already on the page, so
// there is no navigation and no re-fetch before the dialog appears.
export default function ModelEditor({
  model,
  categoryId,
}: {
  model: Model;
  categoryId: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const { lock, unlock } = useModalScrollLock();
  const [state, formAction, pending] = useActionState<
    ModelFormState,
    FormData
  >(updateModel, undefined);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    el.addEventListener("close", unlock);
    return () => el.removeEventListener("close", unlock);
  }, [unlock]);

  useEffect(() => {
    if (state && !state.error) {
      dialog.current?.close();
      router.refresh();
    }
  }, [state, router]);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          lock();
          dialog.current?.showModal();
        }}
        className="text-xs font-medium text-muted transition-colors hover:text-brand"
      >
        Edit
      </button>

      <dialog
        ref={dialog}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current?.close();
        }}
        className="m-auto max-h-[85vh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-0 text-left whitespace-normal text-ink shadow-[0_16px_48px_rgba(16,17,20,0.16)] backdrop:bg-[#101114]/35"
      >
        <form action={formAction} className="p-5">
          <h2 className="text-[15px] leading-5 font-semibold tracking-[-0.02em]">
            Edit {model.name}
          </h2>
          <input type="hidden" name="id" value={model.id} />
          <input type="hidden" name="category_id" value={categoryId} />

          <div className="form-stack mt-4">
            <ModelFields model={model} layout="stack" />
          </div>

          {state?.error && (
            <p className="mt-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
              {state.error}
            </p>
          )}

          <div className="form-actions">
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="btn-ghost"
            >
              Cancel
            </button>
            <button className="btn-primary" disabled={pending}>
              {pending ? "Saving…" : "Save model"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
