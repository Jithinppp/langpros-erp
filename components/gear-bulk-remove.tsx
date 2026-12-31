"use client";

import { useActionState, useEffect, useState } from "react";
import { removeProjectGear, type FormState } from "@/app/pm/actions";
import { pushNamedReceipt } from "@/components/receipt";
import { beginGearSave, endGearSave, useGearBusy } from "@/lib/gear-busy";
import {
  beginOptimisticRemove,
  endOptimisticRemove,
} from "@/lib/gear-optimistic";
import { Button } from "@/components/ui/button";

export const GEAR_BULK_FORM_ID = "gear-bulk-remove-form";
const selector = `input[form="${GEAR_BULK_FORM_ID}"][name="line_ids"]`;

export default function GearBulkRemove({ projectId }: { projectId: string }) {
  const busy = useGearBusy();
  const [hasSelection, setHasSelection] = useState(false);

  useEffect(() => {
    const sync = () => {
      setHasSelection(
        Array.from(document.querySelectorAll<HTMLInputElement>(selector)).some(
          (input) => input.checked,
        ),
      );
    };
    sync();
    document.addEventListener("change", sync);
    return () => document.removeEventListener("change", sync);
  }, []);

  const [state, formAction, pending] = useActionState<FormState, FormData>(
    async (prev, formData) => {
      // The checkboxes carry either a bare id or a JSON array of ids (group
      // rows), matching the server's parsing.
      const ids = formData
        .getAll("line_ids")
        .flatMap((value) => {
          const raw = String(value);
          if (!raw.startsWith("[")) return [raw];
          try {
            const parsed: unknown = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed.map(String) : [];
          } catch {
            return [];
          }
        })
        .filter(Boolean);
      beginOptimisticRemove(ids);
      beginGearSave();
      let succeeded = false;
      try {
        const result = await removeProjectGear(prev, formData);
        if (result?.receipt) {
          succeeded = true;
          pushNamedReceipt("gear-removed", result.receipt);
        }
        return result;
      } finally {
        endGearSave();
        // On success the refreshed server list removes the rows; clearing the
        // optimistic hide first would make them flash back in.
        if (!succeeded) endOptimisticRemove(ids);
      }
    },
    undefined,
  );

  return (
    <form action={formAction} id={GEAR_BULK_FORM_ID} className="flex flex-col items-end gap-1">
      <input type="hidden" name="project_id" value={projectId} />
      {(hasSelection || state?.error) && (
        <>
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
        </>
      )}
    </form>
  );
}
