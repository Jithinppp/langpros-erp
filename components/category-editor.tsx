"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  updateCategory,
  type CategoryFormState,
} from "@/app/inv/catalog/actions";
import { useModalScrollLock } from "@/components/use-modal-scroll-lock";
import { PencilIcon } from "@/components/icons";

// Category name and code live in a small dialog, the same pattern as models.
export default function CategoryEditor({
  category,
}: {
  category: { id: string; name: string; code: string | null };
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const { lock, unlock } = useModalScrollLock();
  const [state, formAction, pending] = useActionState<
    CategoryFormState,
    FormData
  >(updateCategory, undefined);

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
        title="Edit category"
        aria-label={`Edit ${category.name}`}
        onClick={() => {
          lock();
          dialog.current?.showModal();
        }}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-brand"
      >
        <PencilIcon />
      </button>

      <dialog
        ref={dialog}
        aria-label={`Edit ${category.name}`}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current?.close();
        }}
        className="m-auto max-h-[85vh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-0 text-left whitespace-normal text-ink shadow-[0_16px_48px_rgba(16,17,20,0.16)] backdrop:bg-ink/35"
      >
        <form action={formAction} className="p-5">
          <h2 className="card-title">Edit {category.name}</h2>
          <input type="hidden" name="id" value={category.id} />
          <div className="form-stack mt-4">
            <label>
              <span className="label">Name</span>
              <input
                name="name"
                required
                maxLength={80}
                defaultValue={category.name}
                className="input"
              />
            </label>
            <label>
              <span className="label">Code</span>
              <input
                name="code"
                maxLength={12}
                pattern="[A-Za-z0-9_-]*"
                defaultValue={category.code ?? ""}
                placeholder="e.g. AUD"
                className="input"
              />
              <p className="mt-0.5 text-xs text-muted">
                Prefix for new asset tags, e.g. AUD-00042. Existing tags keep
                their code.
              </p>
            </label>
          </div>

          {state?.error && (
            <p role="alert" className="mt-3 text-sm text-negative">
              {state.error}
            </p>
          )}

          <div className="form-actions mt-5">
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="btn-ghost"
            >
              Cancel
            </button>
            <button disabled={pending} className="btn-primary">
              {pending ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
