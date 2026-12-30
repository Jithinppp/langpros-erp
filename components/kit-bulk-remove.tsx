"use client";

import { useActionState, useEffect, useState } from "react";
import { removeKitItems, type KitFormState } from "@/app/inv/kits/actions";
import { pushReceipt } from "@/components/receipt";
import { Button } from "@/components/ui/button";

export const KIT_BULK_REMOVE_FORM_ID = "kit-bulk-remove-form";
const selector = `input[form="${KIT_BULK_REMOVE_FORM_ID}"][name="asset_ids"]`;

export default function KitBulkRemove({ kitId }: { kitId: string }) {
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

  const [state, formAction, pending] = useActionState<KitFormState, FormData>(
    async (prev, formData) => {
      const result = await removeKitItems(prev, formData);
      if (result && !result.error) {
        pushReceipt(result.receipt ?? "Removed from kit");
      }
      return result;
    },
    undefined,
  );

  return (
    <form
      action={formAction}
      id={KIT_BULK_REMOVE_FORM_ID}
      className="flex flex-col items-end gap-1"
    >
      <input type="hidden" name="kit_id" value={kitId} />
      {(hasSelection || state?.error) && (
        <>
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            disabled={pending}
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
