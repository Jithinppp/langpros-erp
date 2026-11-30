"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { pushGearReceipt } from "@/components/receipt";
import { addProjectLine, type FormState } from "@/app/pm/actions";

// The separate sub-rented section: no stock limits, no clash checks — just
// what is being rented in and from whom.
export default function SubRentForm({
  projectId,
  options,
  suppliers,
}: {
  projectId: string;
  options: { id: string; label: string; kind: "asset" | "model" }[];
  suppliers: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<
    FormState,
    FormData
  >(addProjectLine, undefined);
  const [target, setTarget] = useState(options[0] ? `${options[0].kind}:${options[0].id}` : "");

  useEffect(() => {
    if (state && !state.error) {
      pushGearReceipt(state.receipt ?? "Gear item");
      router.refresh();
    }
  }, [state, router]);

  const [kind, id] = target.split(":");

  return (
    <form action={formAction} className="form-stack">
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="subrent" value="on" />
      {/* Exactly one of the two, matching the line's target. */}
      {kind === "asset" && <input type="hidden" name="asset_id" value={id} />}
      {kind === "model" && <input type="hidden" name="model_id" value={id} />}

      <div className="form-grid">
        <label>
          <span className="label">Item</span>
          <select
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            className="input select"
          >
            {options.some((option) => option.kind === "asset") && (
              <optgroup label="Bulk stock">
                {options
                  .filter((option) => option.kind === "asset")
                  .map((option) => (
                    <option key={option.id} value={`asset:${option.id}`}>
                      {option.label.replace(" — bulk stock", "")}
                    </option>
                  ))}
              </optgroup>
            )}
            {options.some((option) => option.kind === "model") && (
              <optgroup label="Numbered units">
                {options
                  .filter((option) => option.kind === "model")
                  .map((option) => (
                    <option key={option.id} value={`model:${option.id}`}>
                      {option.label.replace(" — units", "")}
                    </option>
                  ))}
              </optgroup>
            )}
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
            placeholder="e.g. 1"
            required
            className="input"
          />
        </label>
      </div>
      <div className="form-grid">
        <label>
          <span className="label">Rented from</span>
          <select name="supplier_id" className="input select">
            <option value="">— pick a supplier —</option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Details (cost, pickup, notes)</span>
          <input
            name="notes"
            maxLength={200}
            placeholder="$4/unit · pickup Friday"
            className="input"
          />
        </label>
      </div>
      <div className="form-actions justify-end">
        <button disabled={pending} className="btn-primary">
          {pending ? "Adding…" : "Add sub-rented item"}
        </button>
      </div>
      {state?.error && (
        <p role="alert" className="text-right text-xs text-red-700">{state.error}</p>
      )}
    </form>
  );
}
