"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { pushGearReceipt } from "@/components/receipt";
import { addProjectLine, type FormState } from "@/app/pm/actions";

// One Add button per gear-list row. Errors land right under the row, and a
// success refreshes the list in place — no scroll jump, no lost search.
export default function LineForm({
  projectId,
  hidden,
  maxQty,
  fixedQty,
  quantity,
  onQuantityChange,
}: {
  projectId: string;
  hidden: Record<string, string>;
  /** Cap for count lines (bulk stock, unit models). */
  maxQty?: number;
  /** Serialized items and kits come as exactly one — no quantity input. */
  fixedQty?: boolean;
  /** Controlled quantity so the bulk add and the row Add share one value. */
  quantity?: number;
  onQuantityChange?: (value: number) => void;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(addProjectLine, undefined);

  useEffect(() => {
    if (state && !state.error) {
      pushGearReceipt(state.receipt ?? "Gear item");
      router.refresh();
    }
  }, [state, router]);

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
          <input
            name="quantity"
            type="number"
            min={1}
            max={maxQty}
            {...(quantity !== undefined && onQuantityChange
              ? {
                  value: quantity,
                  onChange: (event: { target: { value: string } }) =>
                    onQuantityChange(Number(event.target.value)),
                }
              : { defaultValue: 1 })}
            placeholder="e.g. 1"
            required
            aria-label="Quantity"
            className="input w-20"
          />
        )}
        <button disabled={pending} className="btn-primary shrink-0">
          {pending ? "Adding…" : "Add"}
        </button>
      </div>
      {state?.error && (
        <p role="alert" className="text-right text-xs text-negative">{state.error}</p>
      )}
    </form>
  );
}
