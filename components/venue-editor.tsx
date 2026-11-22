"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { updateVenue, type FormState } from "@/app/pm/actions";
import { venueFormSchema } from "@/lib/forms";
import { useFormValidation } from "@/lib/use-form-validation";
import FieldError from "@/components/field-error";
import { useModalScrollLock } from "@/components/use-modal-scroll-lock";
import type { Venue } from "@/lib/types";

// Edit a venue straight from the Utils list: access and safety needs ride
// along as checkboxes the crew can plan around.
export default function VenueEditor({ venue }: { venue: Venue }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const { lock, unlock } = useModalScrollLock();
  const close = () => dialog.current?.close();
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(updateVenue, undefined);
  const form = useFormValidation(venueFormSchema, {
    name: venue.name,
    address: venue.address ?? "",
    gmap_url: venue.gmap_url ?? "",
    contact: venue.contact ?? "",
    phone: venue.phone ?? "",
    notes: venue.notes ?? "",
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
        title="Edit venue"
        aria-label={`Edit ${venue.name}`}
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
        aria-label={`Edit ${venue.name}`}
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
            Edit {venue.name}
          </h2>
          <input type="hidden" name="id" value={venue.id} />

          <div className="form-stack mt-4">
            <div className="form-grid">
              <label>
                <span className="label">Name</span>
                <input {...form.bind("name")} name="name" maxLength={120} className="input" />
                <FieldError error={form.errors.name} />
              </label>
              <label>
                <span className="label">Address</span>
                <input {...form.bind("address")} name="address" maxLength={240} className="input" />
                <FieldError error={form.errors.address} />
              </label>
            </div>

            <label>
              <span className="label">Google Maps link</span>
              <input
                {...form.bind("gmap_url")}
                name="gmap_url"
                maxLength={500}
                placeholder="https://maps.google.com/…"
                className="input"
              />
              <FieldError error={form.errors.gmap_url} />
            </label>

            <div className="form-grid">
              <label>
                <span className="label">Venue contact</span>
                <input {...form.bind("contact")} name="contact" maxLength={120} className="input" />
                <FieldError error={form.errors.contact} />
              </label>
              <label>
                <span className="label">Phone</span>
                <input {...form.bind("phone")} name="phone" maxLength={60} className="input" />
                <FieldError error={form.errors.phone} />
              </label>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex items-center gap-2 rounded-lg border border-line bg-page px-3 py-2.5 text-sm text-ink">
                <input
                  type="checkbox"
                  name="passes_required"
                  defaultChecked={venue.passes_required}
                  className="accent-brand"
                />
                Access passes required
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-line bg-page px-3 py-2.5 text-sm text-ink">
                <input
                  type="checkbox"
                  name="ppe_required"
                  defaultChecked={venue.ppe_required}
                  className="accent-brand"
                />
                Safety PPE required
              </label>
            </div>

            <label>
              <span className="label">Notes</span>
              <textarea
                {...form.bind("notes")}
                name="notes"
                rows={2}
                maxLength={500}
                placeholder="Dock access, parking, power, restrictions…"
                className="input"
              />
              <FieldError error={form.errors.notes} />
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
              {pending ? "Saving…" : "Save venue"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
