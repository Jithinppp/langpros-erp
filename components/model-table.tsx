"use client";

import { useState } from "react";
import ConfirmAction from "@/components/confirm-action";
import ModelEditor from "@/components/model-editor";
import { TrashIcon } from "@/components/icons";
import { useAreaHref } from "@/components/use-area-href";
import { formatMoney } from "@/lib/locale";
import { deleteModel, deleteModels } from "@/app/inv/catalog/actions";
import type { Model } from "@/lib/types";

// Models in the selected category, with tick selection for a bulk delete.
// The page keeps ?category= in the URL after a delete, so the category and its
// open tree branch stay selected.
export default function ModelTable({
  models,
  category,
  categories,
}: {
  models: Model[];
  category: string;
  categories: { id: string; path: string }[];
}) {
  const areaLink = useAreaHref();
  const [selected, setSelected] = useState<string[]>([]);
  const refreshHref = areaLink(`/inv/catalog?category=${category}`);

  const present = new Set(models.map((model) => model.id));
  const chosen = selected.filter((id) => present.has(id));
  const allChosen = models.length > 0 && chosen.length === models.length;

  const toggle = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );

  return (
    <>
      {chosen.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-page px-3 py-2">
          <span className="text-sm text-ink">
            {chosen.length} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelected([])}
              className="btn-small"
            >
              Clear
            </button>
            <ConfirmAction
              action={deleteModels}
              toast="removed"
              refreshHref={refreshHref}
              hidden={{ ids: chosen.join(",") }}
              trigger={
                <>
                  <TrashIcon />
                  Delete selected
                </>
              }
              triggerClassName="btn-small"
              triggerLabel={`Delete ${chosen.length} selected models`}
              title={`Delete ${chosen.length} model${chosen.length === 1 ? "" : "s"}?`}
              description="Removes the selected models from the catalog. Assets still assigned to them block the delete."
              confirmLabel="Delete models"
            />
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-b border-line">
            <tr>
              <th className="th w-10">
                <input
                  type="checkbox"
                  checked={allChosen}
                  onChange={() =>
                    setSelected(allChosen ? [] : models.map((model) => model.id))
                  }
                  aria-label="Select all models"
                  className="h-4 w-4 accent-brand"
                  ref={(element) => {
                    if (element) {
                      element.indeterminate = chosen.length > 0 && !allChosen;
                    }
                  }}
                />
              </th>
              <th className="th">Model</th>
              <th className="th">Make</th>
              <th className="th">Weight</th>
              <th className="th">Dimensions</th>
              <th className="th">Hire rate / day</th>
              <th className="th">Replacement cost</th>
              <th className="th">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="row-divide">
            {models.map((model) => (
              <tr
                key={model.id}
                className="transition-colors hover:bg-row-hover"
              >
                <td className="td w-10">
                  <input
                    type="checkbox"
                    checked={selected.includes(model.id)}
                    onChange={() => toggle(model.id)}
                    aria-label={`Select ${model.name}`}
                    className="h-4 w-4 accent-brand"
                  />
                </td>
                <td className="td font-medium text-ink">
                  {model.name}
                  {model.is_numbered && (
                    <span className="badge ml-2 bg-brand-soft text-brand">
                      numbered
                    </span>
                  )}
                </td>
                <td className="td">{model.make ?? "—"}</td>
                <td className="td">
                  {model.weight_kg != null ? `${model.weight_kg} kg` : "—"}
                </td>
                <td className="td">{model.dimensions ?? "—"}</td>
                <td className="td">
                  {model.day_rate != null
                    ? formatMoney(model.day_rate)
                    : "—"}
                </td>
                <td className="td">{formatMoney(model.replacement_cost)}</td>
                <td className="td text-right whitespace-nowrap">
                  <ModelEditor
                    model={model}
                    categoryId={category}
                    categories={categories}
                  />
                  <ConfirmAction
                    action={deleteModel}
                    toast="removed"
                    refreshHref={refreshHref}
                    hidden={{ id: model.id }}
                    trigger={<TrashIcon />}
                    triggerClassName="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-negative-soft hover:text-negative"
                    triggerLabel={`Delete ${model.name}`}
                    title={`Delete ${model.name}?`}
                    description="Removes the model from the catalog. Assets still assigned to it block the delete."
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
