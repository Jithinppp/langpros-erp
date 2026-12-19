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
import { pushReceipt } from "@/components/receipt";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";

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
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);

  const close = useCallback(() => setOpen(false), []);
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
            setOpen(true);
          }}
          className={`${buttonClassName ?? "block w-full text-left"} ${triggerClassName ?? ""}`}
          aria-haspopup="dialog"
        >
          {trigger}
        </button>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-h-[85vh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-[28px] bg-white p-0 text-ink sm:max-w-none">
            <div className="p-5 pr-14">
              <DialogTitle className="card-title">{title}</DialogTitle>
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
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditing(true)}
                          >
                            Edit
                          </Button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>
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
  const [open, setOpen] = useState(false);

  const close = useCallback(() => setOpen(false), []);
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
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
        >
          {trigger}
        </button>

        <Dialog open={open} onOpenChange={setOpen}>
          {open && (
            <DialogContent className="max-h-[85vh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-[28px] bg-white p-0 text-ink sm:max-w-none">
              <div className="p-5 pr-14">
                <DialogTitle className="card-title">{title}</DialogTitle>
                <div className="mt-4">{children}</div>
              </div>
            </DialogContent>
          )}
        </Dialog>
      </div>
    </EntityModalContext.Provider>
  );
}
