"use client";

import { Fragment, useActionState, useState } from "react";
import { addKitItems, type KitFormState } from "@/app/inv/kits/actions";
import { pushReceipt } from "@/components/receipt";
import { PlusIcon } from "@/components/icons";
import { clampQuantity } from "@/lib/gear-selection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";

export type KitAssetChild = {
  id: string;
  label: string;
};

export type KitAssetGroup = {
  key: string;
  modelId: string | null;
  label: string;
  make: string | null;
  free: number;
  children: KitAssetChild[];
};

type KitPick = {
  asset_id?: string;
  model_id?: string | null;
  quantity?: number;
};

function quantityError(text: string, max: number): string | null {
  const value = Number(text.trim());
  if (text.trim() === "" || !Number.isInteger(value) || value < 1) {
    return "invalid";
  }
  if (value > max) return "invalid";
  return null;
}

function KitAddRowForm({
  kitId,
  item,
  label,
  fixedQty,
  quantityText,
  onQuantityChange,
  validationError,
  onAdded,
}: {
  kitId: string;
  item: KitPick;
  label: string;
  fixedQty: boolean;
  quantityText: string;
  onQuantityChange: (value: string) => void;
  validationError?: string | null;
  onAdded: () => void;
}) {
  const [state, formAction, pending] = useActionState<KitFormState, FormData>(
    async (prev, formData) => {
      const result = await addKitItems(prev, formData);
      if (result && !result.error) {
        pushReceipt(result.receipt ?? "Added to kit");
        onAdded();
      }
      return result;
    },
    undefined,
  );

  return (
    <form action={formAction} className="inline-flex flex-col items-end gap-1">
      <input type="hidden" name="kit_id" value={kitId} />
      <input type="hidden" name="items" value={JSON.stringify([item])} />
      <div className="flex items-center justify-end gap-2">
        {!fixedQty && (
          <Input
            name="quantity"
            type="number"
            min={1}
            value={quantityText}
            onChange={(event) => onQuantityChange(event.target.value)}
            placeholder="e.g. 1"
            required
            aria-label="Quantity"
            aria-invalid={validationError ? true : undefined}
            title={validationError ?? undefined}
            className={`w-20 ${
              validationError
                ? "outline-2 outline-offset-2 outline-negative focus-visible:outline-negative"
                : ""
            }`}
          />
        )}
        <button
          disabled={pending || Boolean(validationError)}
          aria-label={`Add ${label} to kit`}
          title={`Add ${label} to kit`}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-brand disabled:opacity-50"
        >
          <PlusIcon />
        </button>
      </div>
      {state?.error && (
        <p role="alert" className="text-right text-xs text-negative">
          {state.error}
        </p>
      )}
    </form>
  );
}

export default function KitAddAssetsTable({
  kitId,
  groups,
}: {
  kitId: string;
  groups: KitAssetGroup[];
}) {
  const [picked, setPicked] = useState<Record<string, KitPick>>({});
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const [state, formAction, pending] = useActionState<KitFormState, FormData>(
    async (prev, formData) => {
      const result = await addKitItems(prev, formData);
      if (result && !result.error) {
        pushReceipt(result.receipt ?? "Added to kit");
        setPicked({});
        setQuantities({});
      }
      return result;
    },
    undefined,
  );

  const quantityTextFor = (group: KitAssetGroup) =>
    quantities[group.key] ?? String(picked[`m:${group.key}`]?.quantity ?? 1);

  const quantityErrorFor = (group: KitAssetGroup): string | null =>
    quantityError(quantityTextFor(group), group.free);

  const qtyFor = (group: KitAssetGroup) => {
    const text = quantityTextFor(group).trim();
    const parsed = text === "" ? Number.NaN : Number(text);
    return clampQuantity(
      Number.isFinite(parsed)
        ? parsed
        : (picked[`m:${group.key}`]?.quantity ?? 1),
      group.free,
    );
  };

  const changeQty = (group: KitAssetGroup, raw: string) => {
    setQuantities((prev) => ({ ...prev, [group.key]: raw }));
    const text = raw.trim();
    const value = Number(text);
    if (
      text === "" ||
      !Number.isInteger(value) ||
      value < 1 ||
      value > group.free
    ) {
      return;
    }
    setPicked((current) => {
      const key = `m:${group.key}`;
      if (!current[key]) return current;
      return {
        ...current,
        [key]: { ...current[key], quantity: value },
      };
    });
  };

  const resetModel = (group: KitAssetGroup) => {
    setQuantities((prev) => {
      if (!(group.key in prev)) return prev;
      const next = { ...prev };
      delete next[group.key];
      return next;
    });
    setPicked((current) => {
      const key = `m:${group.key}`;
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const resetChild = (key: string) => {
    setPicked((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const toggleModel = (group: KitAssetGroup) => {
    const key = `m:${group.key}`;
    setPicked((current) => {
      const next = { ...current };
      if (next[key]) {
        delete next[key];
        return next;
      }
      for (const child of group.children) delete next[`a:${child.id}`];
      next[key] = { model_id: group.modelId, quantity: qtyFor(group) };
      return next;
    });
  };

  const toggleChild = (group: KitAssetGroup, child: KitAssetChild) => {
    const key = `a:${child.id}`;
    setPicked((current) => {
      const next = { ...current };
      if (next[key]) {
        delete next[key];
        return next;
      }
      delete next[`m:${group.key}`];
      next[key] = { asset_id: child.id };
      return next;
    });
  };

  const addable = groups.filter((group) => group.free > 0);
  const pageChosen = addable.filter(
    (group) => Boolean(picked[`m:${group.key}`]),
  ).length;
  const allChosen = addable.length > 0 && pageChosen === addable.length;
  const selectedCount = Object.keys(picked).length;
  const invalidSelection = groups.some(
    (group) =>
      Boolean(picked[`m:${group.key}`]) &&
      quantityErrorFor(group) !== null,
  );

  const toggleAll = () => {
    setPicked((current) => {
      const next = { ...current };
      if (allChosen) {
        for (const group of addable) {
          delete next[`m:${group.key}`];
          for (const child of group.children) delete next[`a:${child.id}`];
        }
        return next;
      }
      for (const group of addable) {
        for (const child of group.children) delete next[`a:${child.id}`];
        next[`m:${group.key}`] = {
          model_id: group.modelId,
          quantity: qtyFor(group),
        };
      }
      return next;
    });
  };

  return (
    <>
      {selectedCount > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-page px-3 py-2">
          <span className="text-sm text-ink">{selectedCount} selected</span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              type="button"
              onClick={() => setPicked({})}
              className="btn-small"
            >
              Clear
            </Button>
            <form action={formAction}>
              <input type="hidden" name="kit_id" value={kitId} />
              <input
                type="hidden"
                name="items"
                value={JSON.stringify(Object.values(picked))}
              />
              <Button disabled={pending || invalidSelection}>
                {pending ? "Adding…" : "Add to kit"}
              </Button>
            </form>
          </div>
        </div>
      )}

      {state?.error && (
        <p role="alert" className="mb-3 text-sm text-negative">
          {state.error}
        </p>
      )}

      <div className="overflow-x-auto">
        <Table className="w-full min-w-[620px] text-sm">
          <TableHeader>
            <TableRow className="text-left">
              <TableHead className="th w-10">
                <input
                  type="checkbox"
                  checked={allChosen}
                  onChange={toggleAll}
                  aria-label="Select all models on this page"
                  className="h-4 w-4 accent-brand"
                  ref={(element) => {
                    if (element) {
                      element.indeterminate = pageChosen > 0 && !allChosen;
                    }
                  }}
                />
              </TableHead>
              <TableHead className="th">Model</TableHead>
              <TableHead className="th">Make</TableHead>
              <TableHead className="th">Availability</TableHead>
              <TableHead className="th text-right">Add</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="row-divide">
            {groups.map((group) => (
              <Fragment key={group.key}>
                <TableRow>
                  <TableCell className="td w-10">
                    <input
                      type="checkbox"
                      checked={Boolean(picked[`m:${group.key}`])}
                      onChange={() => toggleModel(group)}
                      disabled={group.free === 0}
                      aria-label={`Select ${group.label}`}
                      className="h-4 w-4 accent-brand"
                    />
                  </TableCell>
                  <TableCell className="td font-medium text-ink">
                    <div className="flex items-start gap-1.5">
                      {group.children.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpanded((prev) => ({
                              ...prev,
                              [group.key]: !prev[group.key],
                            }))
                          }
                          aria-expanded={Boolean(expanded[group.key])}
                          aria-label={`Show assets in ${group.label}`}
                          className="-ml-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-soft hover:text-ink"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                            className={`h-3.5 w-3.5 transition-transform ${
                              expanded[group.key] ? "rotate-90" : ""
                            }`}
                          >
                            <path d="m9 18 6-6-6-6" />
                          </svg>
                        </button>
                      )}
                      <span>
                        {group.label}
                        <span className="block text-xs font-normal text-muted">
                          serialized
                        </span>
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="td text-muted">
                    {group.make ?? "—"}
                  </TableCell>
                  <TableCell className="td">
                    <Badge
                      variant="secondary"
                      className="badge bg-positive-soft text-positive"
                    >
                      {group.free} free
                    </Badge>
                  </TableCell>
                  <TableCell className="td text-right">
                    {group.free > 0 ? (
                      <KitAddRowForm
                        kitId={kitId}
                        item={{
                          model_id: group.modelId,
                          quantity: qtyFor(group),
                        }}
                        label={group.label}
                        fixedQty={false}
                        quantityText={quantityTextFor(group)}
                        onQuantityChange={(value) => changeQty(group, value)}
                        validationError={quantityErrorFor(group)}
                        onAdded={() => resetModel(group)}
                      />
                    ) : null}
                  </TableCell>
                </TableRow>
                {expanded[group.key] &&
                  group.children.map((child) => (
                    <TableRow key={child.id} className="hover:bg-row-hover">
                      <TableCell className="td w-10">
                        <input
                          type="checkbox"
                          checked={Boolean(picked[`a:${child.id}`])}
                          onChange={() => toggleChild(group, child)}
                          aria-label={`Select ${child.label}`}
                          className="h-4 w-4 accent-brand"
                        />
                      </TableCell>
                      <TableCell className="td pl-8 font-normal text-ink">
                        {child.label}
                        <span className="mt-0.5 block text-xs text-muted">
                          serialized asset
                        </span>
                      </TableCell>
                      <TableCell className="td text-muted">
                        {group.make ?? "—"}
                      </TableCell>
                      <TableCell className="td">
                        <Badge
                          variant="secondary"
                          className="badge bg-positive-soft text-positive"
                        >
                          available
                        </Badge>
                      </TableCell>
                      <TableCell className="td text-right whitespace-nowrap">
                        <KitAddRowForm
                          kitId={kitId}
                          item={{ asset_id: child.id }}
                          label={child.label}
                          fixedQty
                          quantityText="1"
                          onQuantityChange={() => {}}
                          onAdded={() => resetChild(`a:${child.id}`)}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
