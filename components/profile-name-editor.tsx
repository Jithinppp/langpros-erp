"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  updateMyName,
  type ProfileNameState,
} from "@/app/profile-actions";
import { pushReceipt } from "@/components/receipt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export default function ProfileNameEditor({
  currentName,
}: {
  currentName: string | null;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => setOpen(true)}
      >
        Edit name
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[min(28rem,calc(100vw-2rem))] sm:max-w-none">
          <DialogTitle className="modal-title">Edit name</DialogTitle>
          {open ? (
            <NameForm
              currentName={currentName}
              onDone={() => setOpen(false)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function NameForm({
  currentName,
  onDone,
}: {
  currentName: string | null;
  onDone: () => void;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<
    ProfileNameState,
    FormData
  >(updateMyName, undefined);
  const handled = useRef<ProfileNameState>(undefined);

  useEffect(() => {
    if (state && !state.error && handled.current !== state) {
      handled.current = state;
      pushReceipt(state.receipt ?? "Name updated");
      onDone();
      router.refresh();
    }
  }, [state, onDone, router]);

  return (
    <form action={formAction} className="form-stack mt-4">
      <label>
        <span className="label">Full name</span>
        <Input
          name="full_name"
          defaultValue={currentName ?? ""}
          required
          maxLength={120}
          autoComplete="name"
          placeholder="Your name"
          className="input"
        />
      </label>
      {state?.error && (
        <p role="alert" className="rounded-[20px] bg-negative-soft px-4 py-3 text-sm text-negative">
          {state.error}
        </p>
      )}
      <div className="form-actions">
        <Button type="button" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button disabled={pending}>
          {pending ? "Saving…" : "Save name"}
        </Button>
      </div>
    </form>
  );
}
