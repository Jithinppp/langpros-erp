"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  updateCategory,
  type CategoryFormState,
} from "@/app/inv/catalog/actions";
import { useModalScrollLock } from "@/components/use-modal-scroll-lock";
import CategoryFields from "@/components/category-fields";
import { PencilIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";

// Category name and code live in a small dialog, the same pattern as models.
export default function CategoryEditor({
  category,
  codes,
}: {
  category: { id: string; name: string; code: string | null };
  codes: string[];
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
        className="m-auto max-h-[85vh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-[28px] bg-white p-0 text-left whitespace-normal text-ink shadow-[0_12px_40px_rgba(0,0,0,0.12)] backdrop:bg-ink/35"
      >
        <form action={formAction} className="p-5">
          <h2 className="card-title">Edit {category.name}</h2>
          <input type="hidden" name="id" value={category.id} />
          <div className="mt-4">
            <CategoryFields
              category={{ name: category.name, code: category.code }}
              codes={codes.filter(
                (code) =>
                  code.trim().toUpperCase() !==
                  (category.code ?? "").trim().toUpperCase(),
              )}
            />
            <p className="mt-2 text-xs text-muted">
              Prefix for new asset tags, e.g. AUD-00042. Existing tags keep
              their code.
            </p>
          </div>

          {state?.error && (
            <p role="alert" className="mt-3 text-sm text-negative">
              {state.error}
            </p>
          )}

          <div className="form-actions mt-5">
            <Button variant="secondary"
              type="button"
              onClick={() => dialog.current?.close()}
              className="btn-ghost"
            >
              Cancel
            </Button>
            <Button disabled={pending} className="btn-primary">
              {pending ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
