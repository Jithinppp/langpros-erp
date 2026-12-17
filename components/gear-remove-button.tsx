"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { removeProjectLine, type FormState } from "@/app/pm/actions";
import { pushNamedReceipt } from "@/components/receipt";
import { CloseIcon } from "@/components/icons";

// Remove straight from the gear list — no confirmation dialog. Server-side
// checks (open checkout, frozen project) still refuse with an inline error.
export default function GearRemoveButton({
  lineId,
  projectId,
  label,
}: {
  lineId: string;
  projectId: string;
  label: string;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    removeProjectLine,
    undefined,
  );

  useEffect(() => {
    if (!state) return;
    if (state.receipt) pushNamedReceipt("gear-removed", state.receipt);
    router.refresh();
  }, [state, router]);

  return (
    <form action={formAction} className="inline-flex flex-col items-end gap-1">
      <input type="hidden" name="id" value={lineId} />
      <input type="hidden" name="project_id" value={projectId} />
      <button
        disabled={pending}
        aria-label={`Remove ${label}`}
        title={`Remove ${label}`}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-negative-soft hover:text-negative disabled:opacity-50"
      >
        <CloseIcon />
      </button>
      {state?.error && (
        <p role="alert" className="text-right text-xs text-negative">
          {state.error}
        </p>
      )}
    </form>
  );
}
