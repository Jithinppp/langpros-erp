import type { Model } from "@/lib/types";

// Shared model fields: used by the "New model" form and by the edit modal,
// so the two can never drift apart.
export default function ModelFields({
  model,
  layout = "grid",
}: {
  model: Model | null;
  layout?: "grid" | "stack";
}) {
  return (
    <>
      <div className={layout === "grid" ? "form-grid" : "flex flex-col gap-4"}>
        <label>
          <span className="label">Name</span>
          <input
            name="name"
            placeholder="e.g. FX6"
            required
            defaultValue={model?.name ?? ""}
            className="input"
          />
        </label>
        <label>
          <span className="label">Make</span>
          <input
            name="make"
            placeholder="e.g. Sony"
            defaultValue={model?.make ?? ""}
            className="input"
          />
        </label>
        <label>
          <span className="label">Weight (kg)</span>
          <input
            name="weight_kg"
            type="number"
            step="0.01"
            min={0}
            max={100000}
            placeholder="0.00"
            defaultValue={model?.weight_kg ?? ""}
            className="input"
          />
        </label>
        <label>
          <span className="label">Dimensions</span>
          <input
            name="dimensions"
            placeholder="e.g. 130 x 200 x 220"
            defaultValue={model?.dimensions ?? ""}
            className="input"
          />
        </label>
        <label>
          <span className="label">Replacement cost</span>
          <input
            name="replacement_cost"
            type="number"
            step="0.01"
            min={0}
            max={100000000}
            placeholder="0.00"
            defaultValue={model?.replacement_cost ?? ""}
            className="input"
          />
        </label>
      </div>
      <label>
        <span className="label">Description</span>
        <textarea
          name="description"
          placeholder="Notes about this model"
          rows={2}
          maxLength={500}
          defaultValue={model?.description ?? ""}
          className="input"
        />
      </label>
      <label className="flex items-start gap-2.5 text-sm text-ink">
        <input
          type="checkbox"
          name="is_numbered"
          defaultChecked={model?.is_numbered ?? false}
          className="mt-0.5 accent-brand"
        />
        <span>
          <span className="block font-medium">Can have numbered units</span>
          <span className="block text-xs text-muted">
            Track this model as individual numbered units. Untick for bulk
            stock.
          </span>
        </span>
      </label>
    </>
  );
}
