"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { addProjectLine, type FormState } from "@/app/pm/actions";

// One Add button per gear-list row. Errors land right under the row, and a
// success refreshes the list in place — no scroll jump, no lost search.
export default function LineForm({
  projectId,
  hidden,
  maxQty,
}: {
  projectId: string;
  hidden: Record<string, string>;
  maxQty?: number;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(addProjectLine, undefined);

  useEffect(() => {
    if (state && !state.error) router.refresh();
  }, [state, router]);

  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="project_id" value={projectId} />
        {Object.entries(hidden).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <input
          name="quantity"
          type="number"
          min={1}
          max={maxQty}
          defaultValue={1}
          required
          aria-label="Quantity"
          className="input w-20"
        />
        <button disabled={pending} className="btn-primary shrink-0">
          {pending ? "Adding…" : "Add"}
        </button>
      </div>
      {state?.error && (
        <p className="text-right text-xs text-red-700">{state.error}</p>
      )}
    </form>
  );
}
