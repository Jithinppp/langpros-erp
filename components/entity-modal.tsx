"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { useModalScrollLock } from "@/components/use-modal-scroll-lock";
import { CloseIcon } from "@/components/icons";
import { pushReceipt } from "@/components/receipt";

// The house modal pattern for list pages: a row opens as a read-only
// detail, an Edit button flips the same dialog into its form, and an Add
// button opens the form empty. Forms close or refresh through
// useEntityModal() instead of managing their own dialogs.

type ModalApi = { close: () => void; done: (message?: string) => void };
const EntityModalContext = createContext<ModalApi | null>(null);

export function useEntityModal(): ModalApi {
  const ctx = useContext(EntityModalContext);
  if (!ctx) {
    throw new Error("useEntityModal must be used inside an entity modal");
  }
  return ctx;
}

// A modal form stays mounted after its dialog closes and keeps its action
// state, so close on a successful save exactly once per submitted state.
// Without the ref, any re-render would call done() again — and done()
// refreshes the router, which re-renders the modal, forever.
export function useCloseOnSaved(
  state: { error?: string } | undefined,
  message: string,
) {
  const { done } = useEntityModal();
  const handled = useRef<typeof state>(undefined);
  useEffect(() => {
    if (state && !state.error && handled.current !== state) {
      handled.current = state;
      done(message);
    }
  }, [state, done, message]);
}

const DIALOG_CLASS =
  "m-auto max-h-[85vh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-0 text-left whitespace-normal text-ink shadow-[0_16px_48px_rgba(16,17,20,0.16)] backdrop:bg-ink/35";

// Clicking the row opens the detail; Edit flips to the form.
export default function DetailEditModal({
  trigger,
  title,
  detail,
  edit,
  actions,
  wrapperClassName,
  triggerClassName,
  buttonClassName,
}: {
  trigger: ReactNode;
  title: ReactNode;
  detail: ReactNode;
  /** Omit for read-only viewers — no Edit button is offered. */
  edit?: ReactNode;
  /** Shown beside the title in detail mode (remove, links…). */
  actions?: ReactNode;
  /** e.g. "contents" when the row is a grid and the trigger is an item. */
  wrapperClassName?: string;
  /** Extra classes for the trigger button (e.g. a col-span). */
  triggerClassName?: string;
  /** Replaces the default full-width row trigger, e.g. for an icon button. */
  buttonClassName?: string;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const { lock, unlock } = useModalScrollLock();
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    el.addEventListener("close", unlock);
    return () => el.removeEventListener("close", unlock);
  }, [unlock]);

  const close = useCallback(() => dialog.current?.close(), []);
  const done = useCallback(
    (message?: string) => {
      if (message) pushReceipt(message);
      close();
      router.refresh();
    },
    [close, router],
  );

  return (
    <EntityModalContext.Provider value={{ close, done }}>
      <div className={wrapperClassName}>
        <button
          type="button"
          onClick={() => {
            setEditing(false);
            lock();
            dialog.current?.showModal();
          }}
          className={`${buttonClassName ?? "block w-full text-left"} ${triggerClassName ?? ""}`}
          aria-haspopup="dialog"
        >
          {trigger}
        </button>

        <dialog
          ref={dialog}
          aria-label={typeof title === "string" ? title : "Details"}
          onClick={(event) => {
            if (event.target === dialog.current) close();
          }}
          className={DIALOG_CLASS}
        >
          <div className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="card-title">
                {title}
              </h2>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-ink"
              >
                <CloseIcon />
              </button>
            </div>
            <div className="mt-4">
              {editing && edit ? (
                edit
              ) : (
                <>
                  {detail}
                  {(edit || actions) && (
                    <div className="mt-5 flex items-center justify-end gap-2">
                      {actions}
                      {edit && (
                        <button
                          type="button"
                          onClick={() => setEditing(true)}
                          className="btn-ghost"
                        >
                          Edit
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </dialog>
      </div>
    </EntityModalContext.Provider>
  );
}

// The Add button: opens straight into the form.
export function AddModal({
  trigger,
  title,
  children,
}: {
  trigger: ReactNode;
  title: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const { lock, unlock } = useModalScrollLock();
  // The form mounts per open, so every add starts blank instead of holding
  // the previous entry after its dialog closed.
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const onClose = () => {
      setOpen(false);
      unlock();
    };
    el.addEventListener("close", onClose);
    return () => el.removeEventListener("close", onClose);
  }, [unlock]);

  const close = useCallback(() => dialog.current?.close(), []);
  const done = useCallback(
    (message?: string) => {
      if (message) pushReceipt(message);
      close();
      router.refresh();
    },
    [close, router],
  );

  return (
    <EntityModalContext.Provider value={{ close, done }}>
      <div>
        <button
          type="button"
          onClick={() => {
            lock();
            setOpen(true);
            dialog.current?.showModal();
          }}
          aria-haspopup="dialog"
        >
          {trigger}
        </button>

        <dialog
          ref={dialog}
          aria-label={title}
          onClick={(event) => {
            if (event.target === dialog.current) close();
          }}
          className={DIALOG_CLASS}
        >
          {open && (
            <FormModalWrapper title={title} onClose={close}>
              {children}
            </FormModalWrapper>
          )}
        </dialog>
      </div>
    </EntityModalContext.Provider>
  );
}

// Small inline helper so AddModal's markup stays near-identical to the
// detail modal.
function FormModalWrapper({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="card-title">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-ink"
        >
          <CloseIcon />
        </button>
      </div>
      <div className="mt-4">{children}</div>
    </div>
  );
}
