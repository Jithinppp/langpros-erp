"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { updateModel, type ModelFormState } from "@/app/inv/catalog/actions";
import ModelFields from "@/components/model-fields";
import type { Model } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";

// Edit opens straight from the table: the row data is already on the page, so
// there is no navigation and no re-fetch before the dialog appears.
export default function ModelEditor({
  model,
  categoryId,
  categories,
}: {
  model: Model;
  categoryId: string;
  categories: { id: string; path: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const [state, formAction, pending] = useActionState<
    ModelFormState,
    FormData
  >(async (prev, formData) => {
    const result = await updateModel(prev, formData);
    if (result && !result.error) {
      close();
      router.refresh();
    }
    return result;
  }, undefined);

  return (
    <>
      <button
        type="button"
        title="Edit model"
        aria-label="Edit model"
        onClick={() => setOpen(true)}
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

      <Dialog open={open} onOpenChange={setOpen}>
        {open && (
          <DialogContent className="max-h-[85vh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-[28px] bg-white text-ink sm:max-w-none">
            <DialogTitle className="card-title">Edit {model.name}</DialogTitle>
            <form action={formAction}>
              <input type="hidden" name="id" value={model.id} />

              <div className="form-stack">
                <ModelFields
                  model={model}
                  layout="stack"
                  categoryId={categoryId}
                  categories={categories}
                />
              </div>

              {state?.error && (
                <p
                  role="alert"
                  className="mt-4 rounded-lg border border-negative/15 bg-negative-soft px-4 py-3 text-sm text-negative"
                >
                  {state.error}
                </p>
              )}

              <div className="form-actions">
                <Button
                  variant="secondary"
                  type="button"
                  onClick={close}
                  className="btn-ghost"
                >
                  Cancel
                </Button>
                <Button className="btn-primary" disabled={pending}>
                  {pending ? "Saving…" : "Save model"}
                </Button>
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
