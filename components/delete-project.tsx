"use client";

import { useActionState, useState } from "react";
import { deleteProject, type FormState } from "@/app/pm/actions";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { TrashIcon } from "@/components/icons";

// The project header's delete action; the confirmation asks for the exact job
// number before anything happens, using the shared AlertDialog pattern so the
// destructive modal has no floating close button over its title.
export default function DeleteProject({
  projectId,
  jobId,
}: {
  projectId: string;
  jobId: string;
}) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(deleteProject, undefined);

  return (
    <>
      <button
        type="button"
        aria-label="Delete project"
        title="Delete project"
        onClick={() => {
          setConfirm("");
          setOpen(true);
        }}
        className="icon-action icon-action-danger"
      >
        <TrashIcon />
      </button>

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent className="w-[min(26rem,calc(100vw-2rem))] max-w-none sm:max-w-[26rem]">
          <form action={formAction}>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete {jobId}?</AlertDialogTitle>
              <AlertDialogDescription>
                Removes the project from every list, the calendar and all
                availability windows. Recorded scans stay in the Log. Gear still
                out blocks the delete.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="mt-4">
              <input type="hidden" name="id" value={projectId} />
              <label>
                <span className="label">Type {jobId} to confirm</span>
                <Input
                  name="confirm"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  placeholder={jobId}
                  className="font-mono"
                  autoComplete="off"
                />
              </label>
            </div>

            {state?.error && (
              <p
                role="alert"
                className="mt-3 rounded-[20px] bg-negative-soft px-4 py-2.5 text-sm text-negative"
              >
                {state.error}
              </p>
            )}

            <AlertDialogFooter className="mt-5">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={pending || confirm !== jobId}
              >
                {pending ? "Deleting…" : "Delete project"}
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
