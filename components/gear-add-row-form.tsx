"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { pushGearReceipt } from "@/components/receipt";
import { addProjectLine, type FormState } from "@/app/pm/actions";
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
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(async (prev, formData) => {
    const result = await addProjectLine(prev, formData);
    if (result && !result.error) {
      pushGearReceipt(result.receipt ?? "Gear item");
      onAdded?.();
      router.refresh();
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
