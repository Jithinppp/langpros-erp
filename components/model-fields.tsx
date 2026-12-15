import type { Model } from "@/lib/types";

// Shared model fields: used by the "New model" form and by the edit modal,
// so the two can never drift apart.
export default function ModelFields({
  model,
  layout = "grid",
  categories,
  categoryId,
}: {
  model: Model | null;
  layout?: "grid" | "stack";
  /** Pass to let the model move between categories (edit only). */
  categories?: { id: string; path: string }[];
  categoryId?: string | null;
}) {
  return (
    <>
      <div className={layout === "grid" ? "form-grid" : "flex flex-col gap-4"}>
        {categories && categories.length > 0 && (
          <label className="sm:col-span-2">
            <span className="label">Category</span>
            <select
              name="category_id"
              defaultValue={categoryId ?? model?.category_id ?? ""}
              className="input select"
            >
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.path}
                </option>
              ))}
            </select>
            <p className="mt-0.5 text-xs text-muted">
              Changing the category changes the tag prefix for new units.
            </p>
          </label>
        )}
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
        <label>
          <span className="label">Hire rate / day</span>
          <input
            name="day_rate"
            type="number"
            step="0.01"
            min={0}
            max={100000000}
            placeholder="0.00"
            defaultValue={model?.day_rate ?? ""}
            className="input"
          />
        </label>
        <label>
          <span className="label">Hire rate / week</span>
          <input
            name="week_rate"
            type="number"
            step="0.01"
            min={0}
            max={100000000}
            placeholder="0.00"
            defaultValue={model?.week_rate ?? ""}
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
