"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useModalScrollLock } from "@/components/use-modal-scroll-lock";

export default function ConfirmAction({
  action,
  hidden,
  trigger,
  triggerClassName,
  triggerLabel,
  title,
  description,
  confirmLabel = "Delete",
  danger = true,
  children,
}: {
  action: (formData: FormData) => void | Promise<void>;
  hidden: Record<string, string>;
  trigger: ReactNode;
  triggerClassName?: string;
  triggerLabel?: string;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  children?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { lock, unlock } = useModalScrollLock();
  const close = () => dialog.current?.close();

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    el.addEventListener("close", unlock);
    return () => el.removeEventListener("close", unlock);
  }, [unlock]);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          lock();
          dialog.current?.showModal();
        }}
        aria-label={triggerLabel}
        className={triggerClassName}
      >
        {trigger}
      </button>

      <dialog
        ref={dialog}
        aria-label={title}
        onClick={(event) => {
          if (event.target === dialog.current) close();
        }}
        className="m-auto w-fit min-w-[min(20rem,calc(100vw-2rem))] max-w-[min(26rem,calc(100vw-2rem))] overscroll-contain rounded-2xl border border-line bg-white p-0 text-left whitespace-normal text-ink shadow-[0_16px_48px_rgba(16,17,20,0.16)] backdrop:bg-[#101114]/35"
      >
        <form action={action} className="p-5">
          {Object.entries(hidden).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}

          <h2 className="text-[15px] leading-5 font-semibold tracking-[-0.02em]">
            {title}
          </h2>
          <p className="mt-1.5 text-[13px] leading-[19.5px] text-muted">
            {description}
          </p>

          {children ? <div className="mt-3">{children}</div> : null}

          {/* Stays open until the action's redirect lands: a failure
              surfaces on the page the server sends us to, never behind
              an already-dismissed dialog. */}
          <ConfirmButtons danger={danger} confirmLabel={confirmLabel} close={close} />
        </form>
      </dialog>
    </>
  );
}

// Inside the form, useFormStatus sees the action's real pending state —
// the confirm cannot fire twice, and cancel cannot abandon a running delete.
function ConfirmButtons({
  danger,
  confirmLabel,
  close,
}: {
  danger: boolean;
  confirmLabel: string;
  close: () => void;
}) {
  const { pending } = useFormStatus();
  return (
    <div className="mt-4 flex items-center justify-between gap-3">
      <button
        type="button"
        onClick={close}
        disabled={pending}
        className="btn-ghost"
      >
        Cancel
      </button>
      <button
        className={danger ? "btn-danger" : "btn-primary"}
        disabled={pending}
      >
        {confirmLabel}
      </button>
    </div>
  );
}
