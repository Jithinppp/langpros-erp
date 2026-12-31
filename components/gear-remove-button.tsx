"use client";

import { useActionState, useEffect } from "react";
import { removeProjectLine, type FormState } from "@/app/pm/actions";
import { pushNamedReceipt } from "@/components/receipt";
import { CloseIcon } from "@/components/icons";
import {
  beginGearSave,
  endGearSave,
  useGearBusy,
} from "@/lib/gear-busy";
import {
  beginOptimisticRemove,
  endOptimisticRemove,
} from "@/lib/gear-optimistic";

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
  const busy = useGearBusy();
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    async (prev, formData) => {
      beginOptimisticRemove([lineId]);
      beginGearSave();
      let succeeded = false;
      try {
        const result = await removeProjectLine(prev, formData);
        succeeded = Boolean(result?.receipt);
        return result;
      } finally {
        endGearSave();
        // Keep the row hidden after a successful delete until the refreshed
        // server list drops it; unhiding first makes it flash back briefly.
        if (!succeeded) endOptimisticRemove([lineId]);
      }
    },
    undefined,
  );

  useEffect(() => {
    if (state?.receipt) pushNamedReceipt("gear-removed", state.receipt);
  }, [state]);

  return (
    <form action={formAction} className="inline-flex flex-col items-end gap-1">
      <input type="hidden" name="id" value={lineId} />
      <input type="hidden" name="project_id" value={projectId} />
      <button
        disabled={pending || busy}
        aria-label={`Remove ${label}`}
        title={`Remove ${label}`}
        className="icon-action icon-action-danger disabled:opacity-55"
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
