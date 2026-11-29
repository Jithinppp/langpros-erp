"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { pushGearReceipt } from "@/components/receipt";
import { addProjectLine, type FormState } from "@/app/pm/actions";
import { formatMoney } from "@/lib/locale";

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
};

function money(value: number | null) {
  return formatMoney(value);
}

export default function SubrentAddForm({
  projectId,
  items,
}: {
  projectId: string;
  items: SubrentItem[];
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

  if (items.length === 0) return null;

  return (
    <form action={formAction} className="form-stack">
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="subrent" value="on" />

      <div className="form-grid">
        <label>
          <span className="label">Sub-rented item</span>
          <select
            name="model_id"
            required
            className="input select"
          >
            <option value="">— pick a sub-rented item —</option>
            {items.map((item) => {
              const modelLabel =
                [item.models?.make, item.models?.name]
                  .filter(Boolean)
                  .join(" ") || "—";
              const supplierLabel = item.suppliers?.name ?? "—";
              return (
                <option
                  key={item.id}
                  value={item.model_id}
                  data-supplier-id={item.supplier_id ?? ""}
                >
                  {modelLabel} — {supplierLabel} · {money(
                    item.rental_rate,
                  )} · qty {item.quantity}
                </option>
              );
            })}
          </select>
        </label>
        <label>
          <span className="label">Quantity</span>
          <input
            name="quantity"
            type="number"
            min={1}
            max={10000}
            defaultValue={1}
            required
            className="input"
          />
        </label>
      </div>
      <div className="form-grid">
        <label>
          <span className="label">Notes</span>
          <input
            name="notes"
            maxLength={200}
            placeholder="Pickup, return, crew notes"
            className="input"
          />
        </label>
      </div>
      <div className="form-actions justify-end">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Adding…" : "Add sub-rented item"}
        </button>
      </div>
      {state?.error && (
        <p className="text-right text-xs text-red-700">{state.error}</p>
      )}
    </form>
  );
}
