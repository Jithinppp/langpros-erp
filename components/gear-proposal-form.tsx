"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import {
  createGearProposal,
  updateGearProposal,
  withdrawGearProposal,
  type GearRequestState,
} from "@/app/tech/request-actions";
import { pushReceipt } from "@/components/receipt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function GearProposalForm({
  projectId,
  kind,
  targetId,
  requestId,
  fixedQuantity = false,
  defaultQuantity = 1,
  defaultNotes = "",
  submitLabel = "Request",
  supplierId = null,
}: {
  projectId: string;
  kind: "asset" | "model" | "serialized_model" | "case" | "kit" | "subrent";
  targetId: string;
  requestId?: string;
  fixedQuantity?: boolean;
  defaultQuantity?: number;
  defaultNotes?: string;
  submitLabel?: string;
  supplierId?: string | null;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<GearRequestState, FormData>(
    async (prev, formData) => {
      const result = requestId
        ? await updateGearProposal(prev, formData)
        : await createGearProposal(prev, formData);
      if (result?.receipt) {
        pushReceipt(result.receipt);
        router.refresh();
      }
      return result;
    },
    undefined,
  );

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="target_id" value={targetId} />
      {supplierId && <input type="hidden" name="supplier_id" value={supplierId} />}
      {requestId && <input type="hidden" name="request_id" value={requestId} />}
      {fixedQuantity ? (
        <input type="hidden" name="quantity" value="1" />
      ) : (
        <label>
          <span className="sr-only">Quantity</span>
          <Input
            name="quantity"
            type="number"
            min={1}
            max={10000}
            defaultValue={defaultQuantity}
            required
            aria-label="Quantity"
            className="input w-20"
          />
        </label>
      )}
      <label>
        <span className="sr-only">Note</span>
        <Input
          name="notes"
          maxLength={200}
          defaultValue={defaultNotes}
          placeholder="Note (optional)"
          aria-label="Note"
          className="input w-48"
        />
      </label>
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {pending
          ? requestId
            ? "Saving…"
            : "Requesting…"
          : submitLabel}
      </Button>
      {state?.error && (
        <p role="alert" className="basis-full text-right text-xs text-negative">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function GearProposalWithdrawForm({
  projectId,
  requestId,
}: {
  projectId: string;
  requestId: string;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<GearRequestState, FormData>(
    async (prev, formData) => {
      const result = await withdrawGearProposal(prev, formData);
      if (result?.receipt) {
        pushReceipt(result.receipt);
        router.refresh();
      }
      return result;
    },
    undefined,
  );

  return (
    <form action={formAction} className="inline-flex flex-col items-end gap-1">
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="request_id" value={requestId} />
      <Button type="submit" size="sm" variant="ghost" disabled={pending}>
        {pending ? "Withdrawing…" : "Withdraw"}
      </Button>
      {state?.error && (
        <p role="alert" className="text-right text-xs text-negative">
          {state.error}
        </p>
      )}
    </form>
  );
}
