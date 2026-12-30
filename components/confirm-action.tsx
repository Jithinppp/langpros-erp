"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { pushNamedReceipt } from "@/components/receipt";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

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
  pendingLabel = "Working…",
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
  pendingLabel?: string;
  danger?: boolean;
  /** Show this toast with the action's returned item name, without a redirect. */
  toast?: "gear-removed" | "tech-removed" | "removed";
  /** Navigate here before refreshing, e.g. to keep ?category= after a delete. */
  refreshHref?: string;
  children?: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    setOpen(false);
    pushNamedReceipt(toast, result?.receipt ?? "");
    if (refreshHref) router.replace(refreshHref);
    router.refresh();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        aria-label={triggerLabel}
        aria-haspopup="dialog"
        className={triggerClassName}
      >
        {trigger}
      </button>

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent className="w-[min(26rem,calc(100vw-2rem))] max-w-none sm:max-w-[26rem]">
          <form action={run}>
            {Object.entries(hidden).map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}

            <AlertDialogHeader>
              <AlertDialogTitle>{title}</AlertDialogTitle>
              <AlertDialogDescription>{description}</AlertDialogDescription>
            </AlertDialogHeader>

            {children ? <div className="mt-4">{children}</div> : null}
            {error && (
              <p role="alert" className="mt-3 text-[13px] leading-[17px] text-negative">
                {error}
              </p>
            )}

            <AlertDialogFooter className="mt-5">
              <ConfirmButtons
                danger={danger}
                confirmLabel={confirmLabel}
                pendingLabel={pendingLabel}
                close={() => setOpen(false)}
              />
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// Inside the form, useFormStatus sees the action's real pending state —
// the confirm cannot fire twice, and cancel cannot abandon a running delete.
function ConfirmButtons({
  danger,
  confirmLabel,
  pendingLabel,
  close,
}: {
  danger: boolean;
  confirmLabel: string;
  pendingLabel: string;
  close: () => void;
}) {
  const { pending } = useFormStatus();
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        onClick={close}
        disabled={pending}
      >
        Cancel
      </Button>
      <Button
        type="submit"
        variant={danger ? "destructive" : "default"}
        disabled={pending}
      >
        {pending ? pendingLabel : confirmLabel}
      </Button>
    </>
  );
}
