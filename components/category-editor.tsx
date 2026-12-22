"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import {
  updateCategory,
  type CategoryFormState,
} from "@/app/inv/catalog/actions";
import CategoryFields from "@/components/category-fields";
import { PencilIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";

// Category name and code live in a small dialog, the same pattern as models.
export default function CategoryEditor({
  category,
  codes,
}: {
  category: { id: string; name: string; code: string | null };
  codes: string[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const [state, formAction, pending] = useActionState<
    CategoryFormState,
    FormData
  >(async (prev, formData) => {
    const result = await updateCategory(prev, formData);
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
        title="Edit category"
        aria-label={`Edit ${category.name}`}
        onClick={() => setOpen(true)}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-brand"
      >
        <PencilIcon />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        {open && (
          <DialogContent className="max-h-[85vh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-[28px] bg-white text-ink sm:max-w-none">
            <DialogTitle className="card-title">
              Edit {category.name}
            </DialogTitle>
            <form action={formAction}>
              <input type="hidden" name="id" value={category.id} />
              <div>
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
                <Button
                  variant="secondary"
                  type="button"
                  onClick={close}
                  className="btn-ghost"
                >
                  Cancel
                </Button>
                <Button disabled={pending} className="btn-primary">
                  {pending ? "Saving…" : "Save"}
                </Button>
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
