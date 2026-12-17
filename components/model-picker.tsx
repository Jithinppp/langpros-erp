"use client";

import { useEffect, useState } from "react";
import { modelsInCategory, type ModelHit } from "@/app/inv/assets/actions";
import SelectMenu from "@/components/select-menu";

type CategoryOption = { id: string; path: string };

// Category first, then the models filed under it. A hidden input holds the
// chosen id so a disabled or still-loading dropdown never drops `model_id`
// from a form submission.
export default function ModelPicker({
  name = "model_id",
  label = "Model",
  categories,
  defaultValue,
  defaultLabel,
  defaultCategoryId,
}: {
  name?: string;
  label?: string;
  categories: CategoryOption[];
  defaultValue?: string | null;
  defaultLabel?: string | null;
  defaultCategoryId?: string | null;
}) {
  const [categoryId, setCategoryId] = useState(defaultCategoryId ?? "");
  const [modelId, setModelId] = useState(defaultValue ?? "");
  const [models, setModels] = useState<ModelHit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!categoryId) return;
    let cancelled = false;
    modelsInCategory(categoryId)
      .then((hits) => {
        if (cancelled) return;
        setModels(hits);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [categoryId]);

  const hasCurrentInList = models.some((model) => model.id === modelId);
  const modelOptions = [
    { value: "", label: loading ? "Loading…" : "— none —" },
    ...(modelId && !hasCurrentInList
      ? [{ value: modelId, label: defaultLabel ?? "Current model" }]
      : []),
    ...models.map((model) => ({
      value: model.id,
      label: `${model.name}${model.make ? ` — ${model.make}` : ""}`,
    })),
  ];

  return (
    <div className="flex flex-col gap-4">
      <input type="hidden" name={name} value={modelId} />

      <div>
        <span className="label">Category</span>
        <SelectMenu
          ariaLabel="Category"
          value={categoryId}
          options={[
            { value: "", label: "Select a category…" },
            ...categories.map((category) => ({
              value: category.id,
              label: category.path,
            })),
          ]}
          onChange={(event) => {
            const next = event.target.value;
            setCategoryId(next);
            setModelId("");
            setModels([]);
            setLoading(next !== "");
          }}
        />
      </div>

      <div>
        <span className="label">{label}</span>
        <SelectMenu
          ariaLabel={label}
          value={modelId}
          options={modelOptions}
          onChange={(event) => setModelId(event.target.value)}
          disabled={!categoryId || loading}
        />
        {!categoryId && (
          <span className="mt-1.5 block text-xs text-muted">
            Pick a category to choose a model.
          </span>
        )}
      </div>
    </div>
  );
}
