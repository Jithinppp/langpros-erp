"use client";

import { useState } from "react";
import { addUnitsToCase } from "@/app/inv/cases/actions";
import SelectMenu from "@/components/select-menu";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export type CaseUnitModelOption = {
  id: string;
  label: string;
  available: number;
};

export default function CaseAddUnitsForm({
  caseId,
  models,
}: {
  caseId: string;
  models: CaseUnitModelOption[];
}) {
  const [modelId, setModelId] = useState("");
  const selected = models.find((model) => model.id === modelId) ?? null;
  const maxQuantity = selected ? Math.max(1, selected.available) : 5000;
  const defaultQuantity = selected
    ? Math.max(1, Math.min(100, selected.available))
    : 100;
  const noStock = selected !== null && selected.available <= 0;

  return (
    <>
      <form
        action={addUnitsToCase}
        className="mt-3 flex flex-wrap items-end gap-3"
      >
        <input type="hidden" name="case_id" value={caseId} />
        <div className="min-w-[12rem] flex-1">
          <span className="label">Model</span>
          <SelectMenu
            name="model_id"
            ariaLabel="Model"
            value={modelId}
            onChange={(event) => setModelId(event.target.value)}
            options={[
              { value: "", label: "— pick a model —" },
              ...models.map((model) => ({
                value: model.id,
                label: model.label,
              })),
            ]}
          />
        </div>
        <label>
          <span className="label">Quantity</span>
          <Input
            key={modelId || "none"}
            name="quantity"
            type="number"
            min={1}
            max={maxQuantity}
            defaultValue={defaultQuantity}
            placeholder="e.g. 100"
            required
            className="input w-24"
          />
        </label>
        <Button className="shrink-0" disabled={noStock}>
          Add units
        </Button>
      </form>
      <p className="mt-2 text-xs text-muted" aria-live="polite">
        {selected === null
          ? "Pick a model to see how many units are available."
          : selected.available > 0
            ? `${selected.available} available · takes the next free units in code order.`
            : "No available units for this model — all are out, deleted, or already in a case."}
      </p>
    </>
  );
}
