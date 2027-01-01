"use client";

import { useActionState } from "react";
import { pushGearReceipt, pushReceipt } from "@/components/receipt";
import { addProjectLine, type FormState } from "@/app/pm/actions";
import { createGearProposal } from "@/app/tech/request-actions";
import { PlusIcon } from "@/components/icons";
import { Input } from "@/components/ui/input";

// One Add button per Add gear row. The quantity stays editable as text so
// clearing and retyping never snaps back mid-edit; validation runs on the
// typed value and the server re-checks it on submit.
export default function GearAddRowForm({
  projectId,
  hidden,
  label,
  maxQty,
  fixedQty,
  quantityText,
  onQuantityChange,
  validationError,
  onAdded,
  mode = "add",
}: {
  projectId: string;
  hidden: Record<string, string>;
  label?: string;
  maxQty?: number;
  fixedQty?: boolean;
  quantityText: string;
  onQuantityChange: (value: string) => void;
  validationError?: string | null;
  onAdded?: () => void;
  mode?: "add" | "propose";
}) {
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(async (prev, formData) => {
    if (mode === "propose") {
      const proposal = new FormData();
      proposal.set("project_id", projectId);
      if (hidden.serialized_model_id) {
        proposal.set("kind", "serialized_model");
        proposal.set("target_id", hidden.serialized_model_id);
      } else if (hidden.case_id) {
        proposal.set("kind", "case");
        proposal.set("target_id", hidden.case_id);
      } else if (hidden.kit_id) {
        proposal.set("kind", "kit");
        proposal.set("target_id", hidden.kit_id);
      } else if (hidden.asset_id) {
        proposal.set("kind", "asset");
        proposal.set("target_id", hidden.asset_id);
      } else if (hidden.model_id) {
        proposal.set("kind", "model");
        proposal.set("target_id", hidden.model_id);
      }
      proposal.set("quantity", formData.get("quantity")?.toString() ?? "1");
      proposal.set("notes", formData.get("notes")?.toString() ?? "");
      const result = await createGearProposal(prev, proposal);
      if (result && !result.error) {
        pushReceipt(result.receipt ?? "Gear request sent");
        onAdded?.();
      }
      return result;
    }
    const result = await addProjectLine(prev, formData);
    if (result && !result.error) {
      pushGearReceipt(result.receipt ?? "Gear item");
      onAdded?.();
    }
    return result;
  }, undefined);

  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="project_id" value={projectId} />
        {Object.entries(hidden).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        {fixedQty ? (
          <input type="hidden" name="quantity" value="1" />
        ) : (
          <Input
            name="quantity"
            type="number"
            min={1}
            max={maxQty}
            value={quantityText}
            onChange={(event) => onQuantityChange(event.target.value)}
            placeholder="e.g. 1"
            required
            aria-label="Quantity"
            aria-invalid={validationError ? true : undefined}
            title={validationError ?? undefined}
            className={`w-20 ${
              validationError
                ? "outline-2 outline-offset-2 outline-negative focus-visible:outline-negative"
                : ""
            }`}
          />
        )}
        <button
          disabled={pending || Boolean(validationError)}
          aria-label={label ? `Add ${label}` : "Add gear"}
          title={label ? `Add ${label}` : "Add gear"}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-brand disabled:opacity-50"
        >
          <PlusIcon />
        </button>
      </div>
      {state?.error ? (
        <p role="alert" className="text-right text-xs text-negative">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
