"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { updateClient, type FormState } from "@/app/pm/actions";
import { useModalScrollLock } from "@/components/use-modal-scroll-lock";
import type { Client } from "@/lib/types";

// Edit opens straight from the list; the row data is already on the page.
export default function ClientEditor({ client }: { client: Client }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const { lock, unlock } = useModalScrollLock();
  const close = () => dialog.current?.close();
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(updateClient, undefined);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    el.addEventListener("close", unlock);
    return () => el.removeEventListener("close", unlock);
  }, [unlock]);

  // Close only when the save worked; errors stay visible in the dialog.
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
        title="Edit client"
        aria-label="Edit client"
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
        aria-label={`Edit ${client.name}`}
        onClick={(event) => {
          if (event.target === dialog.current) close();
        }}
        className="m-auto max-h-[85vh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-0 text-left whitespace-normal text-ink shadow-[0_16px_48px_rgba(16,17,20,0.16)] backdrop:bg-[#101114]/35"
      >
        <form action={formAction} className="p-5">
          <h2 className="text-[15px] leading-5 font-semibold tracking-[-0.02em]">
            Edit {client.name}
          </h2>
          <input type="hidden" name="id" value={client.id} />

          <div className="form-stack mt-4">
            <div className="form-grid">
              <label>
                <span className="label">Name</span>
                <input
                  name="name"
                  defaultValue={client.name}
                  required
                  maxLength={120}
                  className="input"
                />
              </label>
              <label>
                <span className="label">Contact</span>
                <input
                  name="contact"
                  defaultValue={client.contact ?? ""}
                  maxLength={120}
                  className="input"
                />
              </label>
            </div>
            <label>
              <span className="label">Phone numbers</span>
              <textarea
                name="phones"
                rows={2}
                maxLength={500}
                placeholder="One per line"
                defaultValue={client.phones ?? client.phone ?? ""}
                className="input"
              />
            </label>
            <div className="form-grid">
              <label>
                <span className="label">Email</span>
                <input
                  name="email"
                  type="email"
                  defaultValue={client.email ?? ""}
                  maxLength={160}
                  className="input"
                />
              </label>
              <label>
                <span className="label">Website</span>
                <input
                  name="website"
                  defaultValue={client.website ?? ""}
                  maxLength={240}
                  placeholder="https://…"
                  className="input"
                />
              </label>
            </div>
            <label>
              <span className="label">Notes</span>
              <textarea
                name="notes"
                rows={2}
                maxLength={500}
                defaultValue={client.notes ?? ""}
                className="input"
              />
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
            <button disabled={pending} className="btn-primary">
              {pending ? "Saving…" : "Save client"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
