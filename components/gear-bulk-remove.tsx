"use client";

import { useActionState } from "react";
import { removeProjectGear, type FormState } from "@/app/pm/actions";
import { pushNamedReceipt } from "@/components/receipt";
import { beginGearSave, endGearSave, useGearBusy } from "@/lib/gear-busy";
import { Button } from "@/components/ui/button";

export const GEAR_BULK_FORM_ID = "gear-bulk-remove-form";

export default function GearBulkRemove({ projectId }: { projectId: string }) {
  const busy = useGearBusy();
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    async (prev, formData) => {
      beginGearSave();
      try {
        const result = await removeProjectGear(prev, formData);
        if (result?.receipt) {
          pushNamedReceipt("gear-removed", result.receipt);
        }
        return result;
      } finally {
        endGearSave();
      }
    },
    undefined,
  );

  return (
    <form action={formAction} id={GEAR_BULK_FORM_ID} className="flex flex-col items-end gap-1">
      <input type="hidden" name="project_id" value={projectId} />
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        disabled={pending || busy}
      >
        {pending ? "Removing…" : "Remove selected"}
      </Button>
      {state?.error && (
        <p role="alert" className="text-right text-xs text-negative">
          {state.error}
        </p>
      )}
    </form>
  );
}
