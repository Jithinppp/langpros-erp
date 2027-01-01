"use client";

import { Input } from "@/components/ui/input";
import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { pushGearReceipt, pushReceipt } from "@/components/receipt";
import { addProjectLine, type FormState } from "@/app/pm/actions";
import { createGearProposal } from "@/app/tech/request-actions";
import { formatMoney } from "@/lib/locale";
import { Button } from "@/components/ui/button";

type SubrentItem = {
  id: string;
  model_id: string;
  quantity: number;
  rental_rate: number | null;
  supplier_id: string | null;
  industry_details: string | null;
  status: string;
  models: { name: string | null; make: string | null } | null;
  suppliers: { name: string | null } | null;
  /** Still addable on this project (rented in minus already booked). */
  remaining?: number;
  requested?: boolean;
};

function money(value: number | null) {
  return formatMoney(value);
}

// The sub-rented items are shown in full — supplier, rate, quantity and
// industry notes — so the planner knows where the gear comes from and what
// it costs before adding it. The chosen row's id lets the server resolve the
// model and supplier, so the form needs no client state.
export default function SubrentAddForm({
  projectId,
  items,
  mode = "add",
}: {
  projectId: string;
  items: SubrentItem[];
  mode?: "add" | "propose";
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = items.find((item) => item.id === selectedId) ?? null;
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    async (prev, formData) =>
      mode === "propose"
        ? createGearProposal(prev, formData)
        : addProjectLine(prev, formData),
    undefined,
  );

  useEffect(() => {
    if (state && !state.error) {
      if (mode === "propose") pushReceipt(state.receipt ?? "Gear request sent");
      else pushGearReceipt(state.receipt ?? "Gear item");
      formRef.current?.reset();
      router.refresh();
    }
  }, [state, router, mode]);

  if (items.length === 0) return null;

  return (
    <form ref={formRef} action={formAction} className="form-stack">
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="subrent" value="on" />

      <fieldset>
        <legend className="label mb-2">Sub-rented item</legend>
        <div className="space-y-2">
          {items.map((item) => {
            const modelLabel =
              [item.models?.make, item.models?.name]
                .filter(Boolean)
                .join(" ") || "—";
            const supplierLabel = item.suppliers?.name ?? "No supplier";
            const remaining = item.remaining ?? item.quantity;
            const exhausted = remaining <= 0 || Boolean(item.requested);
            return (
              <label
                key={item.id}
                className={`flex items-center gap-3 rounded-lg border border-line bg-page px-3 py-2 transition-colors has-[:checked]:border-brand has-[:checked]:bg-brand-soft ${
                  exhausted
                    ? "cursor-not-allowed opacity-60"
                    : "cursor-pointer hover:bg-row-hover"
                }`}
              >
                <input
                  type="radio"
                  name="subrent_item_id"
                  value={item.id}
                  required
                  disabled={exhausted}
                  onChange={() => setSelectedId(item.id)}
                  className="shrink-0 accent-brand"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-ink">
                    {modelLabel}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    From {supplierLabel} · {money(item.rental_rate)} · qty{" "}
                    {item.quantity}
                    {item.requested
                      ? " · requested"
                      : exhausted
                        ? " · all on this project"
                        : ` · ${remaining} left`}
                  </span>
                  {item.industry_details && (
                    <span className="mt-0.5 block text-xs italic text-muted">
                      {item.industry_details}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="form-grid">
        <label>
          <span className="label">Quantity</span>
          <Input
            name="quantity"
            type="number"
            min={1}
            max={selected ? (selected.remaining ?? selected.quantity) : undefined}
            defaultValue={1}
            required
            className="input"
          />
          {selected && (
            <p className="mt-0.5 text-xs text-muted">
              {(selected.remaining ?? selected.quantity)} of{" "}
              {selected.quantity} left to add.
            </p>
          )}
        </label>
        <label>
          <span className="label">Notes</span>
          <Input
            name="notes"
            maxLength={200}
            placeholder="Pickup, return, crew notes"
            className="input"
          />
        </label>
      </div>

      <div className="form-actions justify-end">
        <Button type="submit" disabled={pending}>
          {pending
            ? mode === "propose"
              ? "Requesting…"
              : "Adding…"
            : mode === "propose"
              ? "Request sub-rented item"
              : "Add sub-rented item"}
        </Button>
      </div>
      {state?.error && (
        <p role="alert" className="text-right text-xs text-negative">{state.error}</p>
      )}
    </form>
  );
}
