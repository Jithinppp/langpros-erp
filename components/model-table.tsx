"use client";

import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { useState } from "react";
import ConfirmAction from "@/components/confirm-action";
import ModelEditor from "@/components/model-editor";
import { TrashIcon } from "@/components/icons";
import { useAreaHref } from "@/components/use-area-href";
import { formatMoney } from "@/lib/locale";
import { deleteModel, deleteModels } from "@/app/inv/catalog/actions";
import type { Model } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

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
            <Button variant="secondary" size="sm"
              type="button"
              onClick={() => setSelected([])}
              className="btn-small"
            >
              Clear
            </Button>
            <ConfirmAction
              action={deleteModels}
              toast="removed"
              refreshHref={refreshHref}
              hidden={{ ids: chosen.join(",") }}
              trigger={
                <>
                  <TrashIcon />
                  Archive selected
                </>
              }
              triggerClassName="btn-small"
              triggerLabel={`Archive ${chosen.length} selected models`}
              title={`Archive ${chosen.length} model${chosen.length === 1 ? "" : "s"}?`}
              description="Archives the selected models from the catalog. Existing assets keep their history."
              confirmLabel="Archive models"
            />
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <Table className="w-full min-w-[820px] text-sm">
          <TableHeader className="border-b border-line">
            <TableRow>
              <TableHead className="th w-10">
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
              </TableHead>
              <TableHead className="th">Model</TableHead>
              <TableHead className="th">Make</TableHead>
              <TableHead className="th">Weight</TableHead>
              <TableHead className="th">Dimensions</TableHead>
              <TableHead className="th">Hire rate / day</TableHead>
              <TableHead className="th">Replacement cost</TableHead>
              <TableHead className="th">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="row-divide">
            {models.map((model) => (
              <TableRow key={model.id} className="relative">
                <TableCell className="td w-10">
                  <input
                    type="checkbox"
                    checked={selected.includes(model.id)}
                    onChange={() => toggle(model.id)}
                    aria-label={`Select ${model.name}`}
                    className="relative z-10 h-4 w-4 accent-brand"
                  />
                </TableCell>
                <TableCell className="td font-medium text-ink">
                  <ModelEditor
                    model={model}
                    categoryId={category}
                    categories={categories}
                    trigger={
                      <span className="sr-only">Edit {model.name}</span>
                    }
                    triggerClassName="row-link"
                  />
                  {model.name}
                  {model.is_numbered && (
                    <Badge variant="secondary" className="badge ml-2 bg-info-soft text-info">
                      numbered
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="td">{model.make ?? "—"}</TableCell>
                <TableCell className="td">
                  {model.weight_kg != null ? `${model.weight_kg} kg` : "—"}
                </TableCell>
                <TableCell className="td">{model.dimensions ?? "—"}</TableCell>
                <TableCell className="td">
                  {model.day_rate != null
                    ? formatMoney(model.day_rate)
                    : "—"}
                </TableCell>
                <TableCell className="td">{formatMoney(model.replacement_cost)}</TableCell>
                <TableCell className="td text-right whitespace-nowrap">
                  <ConfirmAction
                    action={deleteModel}
                    toast="removed"
                    refreshHref={refreshHref}
                    hidden={{ id: model.id }}
                    trigger={<TrashIcon />}
                    triggerClassName="icon-action icon-action-danger"
                    triggerLabel={`Archive ${model.name}`}
                    title={`Archive ${model.name}?`}
                    description="Archives the model from the catalog. Existing assets keep their history."
                    confirmLabel="Archive model"
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
