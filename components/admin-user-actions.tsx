"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createSetupLink,
  setUserDisabled,
} from "@/app/admin/users/actions";
import { pushReceipt } from "@/components/receipt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

export default function AdminUserActions({
  userId,
  name,
  email,
  disabled,
  isSelf,
}: {
  userId: string;
  name: string;
  email: string;
  disabled: boolean;
  isSelf: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [linkEmail, setLinkEmail] = useState(email);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadSetupLink = () => {
    setActionError(null);
    setLinkError(null);
    setCopied(false);
    startTransition(async () => {
      const result = await createSetupLink(userId);
      if (result?.error) {
        setLink(null);
        setLinkError(result.error);
        setLinkOpen(true);
        return;
      }
      if (result?.setupUrl) {
        setLink(result.setupUrl);
        setLinkEmail(result.email ?? email);
        setLinkOpen(true);
      }
    });
  };

  const toggleDisabled = () => {
    setActionError(null);
    startTransition(async () => {
      const result = await setUserDisabled(userId, !disabled);
      if (result?.error) {
        setActionError(result.error);
        return;
      }
      setConfirmOpen(false);
      pushReceipt(
        result?.receipt ?? (disabled ? `${name} reactivated` : `${name} disabled`),
      );
      router.refresh();
    });
  };

  const copyLink = async () => {
    if (!link) return;
    setLinkError(null);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setLinkError("Could not copy automatically. Select the link and copy it.");
    }
  };

  return (
    <>
      <div className="flex flex-col items-end gap-1">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            className="btn-small"
            disabled={pending || disabled}
            onClick={loadSetupLink}
          >
            Setup link
          </button>
          {!isSelf && (
            <button
              type="button"
              className={`btn-small ${disabled ? "" : "text-negative"}`}
              disabled={pending}
              onClick={() => {
                if (disabled) toggleDisabled();
                else setConfirmOpen(true);
              }}
            >
              {pending ? "Working…" : disabled ? "Reactivate" : "Disable"}
            </button>
          )}
        </div>
        {actionError && (
          <p role="alert" className="max-w-56 text-right text-xs text-negative">
            {actionError}
          </p>
        )}
      </div>

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!pending) setConfirmOpen(open);
        }}
      >
        <AlertDialogContent className="w-[min(26rem,calc(100vw-2rem))] max-w-none sm:max-w-[26rem]">
          <AlertDialogHeader>
            <AlertDialogTitle>Disable {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              They won&apos;t be able to sign in on web or mobile until you
              reactivate them. Their history and assignments stay intact.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {actionError && (
            <p role="alert" className="mt-3 text-[13px] leading-[17px] text-negative">
              {actionError}
            </p>
          )}
          <AlertDialogFooter className="mt-5">
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={toggleDisabled}
            >
              {pending ? "Disabling…" : "Disable user"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={linkOpen}
        onOpenChange={(open) => {
          if (!pending) setLinkOpen(open);
        }}
      >
        <DialogContent className="w-[min(34rem,calc(100vw-2rem))] sm:max-w-none">
          <DialogTitle className="modal-title">Setup link</DialogTitle>
          <DialogDescription className="mt-2 text-sm text-muted">
            {link
              ? `Send this link to ${linkEmail}. It signs them in so they can set their password.`
              : "Create a one-time setup link for this user."}
          </DialogDescription>
          {linkError && (
            <p role="alert" className="mt-3 rounded-[20px] bg-negative-soft px-4 py-3 text-sm text-negative">
              {linkError}
            </p>
          )}
          {link ? (
            <div className="mt-4 space-y-3">
              <Input
                readOnly
                value={link}
                aria-label="Setup link"
                className="font-mono text-xs"
                onFocus={(event) => event.currentTarget.select()}
              />
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void copyLink()}
                >
                  {copied ? "Copied" : "Copy link"}
                </Button>
                <Button type="button" onClick={() => setLinkOpen(false)}>
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-5 flex justify-end">
              <Button type="button" variant="ghost" onClick={() => setLinkOpen(false)}>
                Close
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
