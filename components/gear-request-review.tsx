"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import {
  approveAllGearRequests,
  approveGearRequest,
  rejectGearRequest,
  type ReviewRequestState,
} from "@/app/pm/gear-request-actions";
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

export function GearRequestReviewActions({
  requestId,
}: {
  requestId: string;
}) {
  const router = useRouter();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [approveState, approveAction, approving] = useActionState<
    ReviewRequestState,
    FormData
  >(async (prev, formData) => {
    const result = await approveGearRequest(prev, formData);
    if (result?.receipt) {
      pushReceipt(result.receipt);
      router.refresh();
    }
    return result;
  }, undefined);
  const [rejectState, rejectAction, rejecting] = useActionState<
    ReviewRequestState,
    FormData
  >(async (prev, formData) => {
    const result = await rejectGearRequest(prev, formData);
    if (result?.receipt) {
      pushReceipt(result.receipt);
      setRejectOpen(false);
      router.refresh();
    }
    return result;
  }, undefined);

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <form action={approveAction}>
          <input type="hidden" name="request_id" value={requestId} />
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            disabled={approving || rejecting}
          >
            {approving ? "Approving…" : "Approve"}
          </Button>
        </form>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={approving || rejecting}
          onClick={() => setRejectOpen(true)}
        >
          Reject
        </Button>
      </div>
      {approveState?.error && (
        <p role="alert" className="max-w-64 text-right text-xs text-negative">
          {approveState.error}
        </p>
      )}

      <AlertDialog
        open={rejectOpen}
        onOpenChange={(open) => {
          if (!rejecting) setRejectOpen(open);
        }}
      >
        <AlertDialogContent className="w-[min(26rem,calc(100vw-2rem))] max-w-none sm:max-w-[26rem]">
          <form action={rejectAction}>
            <input type="hidden" name="request_id" value={requestId} />
            <AlertDialogHeader>
              <AlertDialogTitle>Reject gear request?</AlertDialogTitle>
              <AlertDialogDescription>
                The technician will see it was rejected and can send a new
                request later.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <label className="mt-4 block">
              <span className="label">Reason (optional)</span>
              <Input
                name="review_note"
                maxLength={300}
                placeholder="e.g. Not available on these dates"
                className="input"
              />
            </label>
            {rejectState?.error && (
              <p role="alert" className="mt-3 text-[13px] leading-[17px] text-negative">
                {rejectState.error}
              </p>
            )}
            <AlertDialogFooter className="mt-5">
              <Button
                type="button"
                variant="ghost"
                disabled={rejecting}
                onClick={() => setRejectOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="destructive" disabled={rejecting}>
                {rejecting ? "Rejecting…" : "Reject request"}
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function ApproveAllGearRequests({
  projectId,
  count,
}: {
  projectId: string;
  count: number;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<
    ReviewRequestState,
    FormData
  >(async (prev, formData) => {
    const result = await approveAllGearRequests(prev, formData);
    if (result?.receipt) {
      pushReceipt(result.receipt);
      router.refresh();
    }
    return result;
  }, undefined);

  return (
    <div className="flex flex-col items-end gap-1">
      <form action={formAction}>
        <input type="hidden" name="project_id" value={projectId} />
        <Button type="submit" size="sm" variant="secondary" disabled={pending || count === 0}>
          {pending ? "Approving…" : `Approve all (${count})`}
        </Button>
      </form>
      {state?.error && (
        <p role="alert" className="max-w-72 text-right text-xs text-negative">
          {state.error}
        </p>
      )}
    </div>
  );
}
