"use client";

import { useEffect, useState } from "react";
import { modelsInCategory, type ModelHit } from "@/app/inv/assets/actions";

type CategoryOption = { id: string; path: string };

// Category first, then the models filed under it. A hidden input holds the
// chosen id so a disabled or still-loading <select> never drops `model_id`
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

  const hasCurrentInList = models.some((m) => m.id === modelId);

  return (
    <div className="flex flex-col gap-4">
      <input type="hidden" name={name} value={modelId} />

      <label>
        <span className="label">Category</span>
        <select
          value={categoryId}
          onChange={(event) => {
            const next = event.target.value;
            setCategoryId(next);
            setModelId("");
            setModels([]);
            setLoading(next !== "");
          }}
          className="input select"
        >
          <option value="">Select a category…</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.path}
            </option>
          ))}
        </select>
      </label>

      <label>
        <span className="label">{label}</span>
        <select
          value={modelId}
          onChange={(event) => setModelId(event.target.value)}
          disabled={!categoryId || loading}
          className="input select"
        >
          <option value="">— none —</option>
          {loading && <option value="">Loading…</option>}
          {modelId && !hasCurrentInList && (
            <option value={modelId}>{defaultLabel ?? "Current model"}</option>
          )}
          {models.map((model) => (
            <option key={model.id} value={model.id}>
              {model.name}
              {model.make ? ` — ${model.make}` : ""}
            </option>
          ))}
        </select>
        {!categoryId && (
          <span className="mt-1.5 block text-xs text-muted">
            Pick a category to choose a model.
          </span>
        )}
      </label>
    </div>
  );
}
