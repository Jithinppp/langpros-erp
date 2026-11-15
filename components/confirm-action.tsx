"use client";

import { useRef, type ReactNode } from "react";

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
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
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
        className="m-auto w-fit min-w-[min(20rem,calc(100vw-2rem))] max-w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-line bg-white p-0 text-ink shadow-[0_16px_48px_rgba(16,17,20,0.16)] backdrop:bg-[#101114]/35"
      >
        {/* shortcut: closes optimistically; a server error surfaces on the page, not in the dialog. */}
        <form action={action} onSubmit={close} className="p-5">
          {Object.entries(hidden).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}

          <h2 className="text-[15px] leading-5 font-semibold tracking-[-0.02em]">
            {title}
          </h2>
          <p className="mt-1.5 text-[13px] leading-[19.5px] text-muted">
            {description}
          </p>

          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={close}
              className="min-h-9 rounded-[10px] bg-[rgba(148,151,169,0.11)] px-3 text-[13px] font-medium text-ink transition-colors hover:bg-[rgba(148,151,169,0.18)]"
            >
              Cancel
            </button>
            <button
              className={
                danger
                  ? "inline-flex min-h-9 items-center rounded-[10px] bg-[#d92d20] px-3 text-[13px] font-semibold text-white transition-colors hover:bg-[#b42318] disabled:opacity-50"
                  : "inline-flex min-h-9 items-center rounded-[10px] bg-brand px-3 text-[13px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
              }
            >
              {confirmLabel}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
