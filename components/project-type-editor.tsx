"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { updateProjectType, type FormState } from "@/app/pm/actions";
import { projectTypeFormSchema } from "@/lib/forms";
import { useFormValidation } from "@/lib/use-form-validation";
import FieldError from "@/components/field-error";
import { useModalScrollLock } from "@/components/use-modal-scroll-lock";
import type { ProjectType } from "@/lib/types";

// Edit a project type straight from the Utils list.
export default function ProjectTypeEditor({ type }: { type: ProjectType }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const { lock, unlock } = useModalScrollLock();
  const close = () => dialog.current?.close();
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(updateProjectType, undefined);
  const form = useFormValidation(projectTypeFormSchema, {
    name: type.name,
    code: type.code,
    description: type.description ?? "",
  });

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    el.addEventListener("close", unlock);
    return () => el.removeEventListener("close", unlock);
  }, [unlock]);

  useEffect(() => {
    if (state && !state.error) {
      close();
      router.refresh();
    }
  }, [state, router]);

  return (
    <>
      <button
        type="button"
        title="Edit type"
        aria-label={`Edit ${type.name}`}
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
        aria-label={`Edit ${type.name}`}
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
            Edit {type.name}
          </h2>
          <input type="hidden" name="id" value={type.id} />

          <div className="form-stack mt-4">
            <div className="form-grid">
              <label>
                <span className="label">Name</span>
                <input {...form.bind("name")} name="name" maxLength={80} className="input" />
                <FieldError error={form.errors.name} />
              </label>
              <label>
                <span className="label">Code</span>
                <input
                  {...form.bind("code")}
                  name="code"
                  maxLength={12}
                  pattern="[A-Za-z0-9_-]*"
                  className="input font-mono"
                />
                <FieldError error={form.errors.code} />
              </label>
            </div>
            <label>
              <span className="label">Description</span>
              <textarea
                {...form.bind("description")}
                name="description"
                rows={2}
                maxLength={500}
                placeholder="What this type covers — shown to anyone picking it"
                className="input"
              />
              <FieldError error={form.errors.description} />
            </label>
          </div>

          {state?.error && (
            <p className="mt-4 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">
              {state.error}
            </p>
          )}

          <div className="form-actions">
            <button type="button" onClick={close} className="btn-ghost">
              Cancel
            </button>
            <button
              disabled={pending || Object.keys(form.errors).length > 0}
              className="btn-primary"
            >
              {pending ? "Saving…" : "Save type"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
