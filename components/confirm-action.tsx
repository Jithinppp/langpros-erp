"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { useModalScrollLock } from "@/components/use-modal-scroll-lock";
import { pushNamedReceipt } from "@/components/receipt";

type Result = { error?: string; receipt?: string };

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
  toast,
  refreshHref,
  children,
}: {
  action: (formData: FormData) => void | Promise<void | Result>;
  hidden: Record<string, string>;
  trigger: ReactNode;
  triggerClassName?: string;
  /** Accessible name for the trigger. Required: icon-only triggers have no text. */
  triggerLabel: string;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  /** Show this toast with the action's returned item name, without a redirect. */
  toast?: "gear-removed" | "tech-removed" | "removed";
  /** Navigate here before refreshing, e.g. to keep ?category= after a delete. */
  refreshHref?: string;
  children?: ReactNode;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const { lock, unlock } = useModalScrollLock();
  const [error, setError] = useState<string | null>(null);
  const close = () => dialog.current?.close();

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    el.addEventListener("close", unlock);
    return () => el.removeEventListener("close", unlock);
  }, [unlock]);

  // With `toast`, the action stays on the page: close here, announce, and
  // refresh the list in place. Without it, the action redirects as before.
  const run = async (formData: FormData) => {
    setError(null);
    const result = await action(formData);
    if (!toast) return;
    if (result?.error) {
      setError(result.error);
      return;
    }
    close();
    pushNamedReceipt(toast, result?.receipt ?? "");
    if (refreshHref) router.replace(refreshHref);
    router.refresh();
  };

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
        className="m-auto w-fit min-w-[min(20rem,calc(100vw-2rem))] max-w-[min(26rem,calc(100vw-2rem))] overscroll-contain rounded-2xl border border-line bg-white p-0 text-left whitespace-normal text-ink shadow-[0_16px_48px_rgba(16,17,20,0.16)] backdrop:bg-ink/35"
      >
        <form action={run} className="p-5">
          {Object.entries(hidden).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}

          <h2 className="card-title">
            {title}
          </h2>
          <p className="mt-2 text-[13px] leading-[19.5px] text-muted">
            {description}
          </p>

          {children ? <div className="mt-3">{children}</div> : null}
          {error && <p role="alert" className="mt-3 text-[13px] text-negative">{error}</p>}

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
