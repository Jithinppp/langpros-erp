"use client";

import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Fragment, useActionState, useState, useSyncExternalStore } from "react";
import { addProjectLines, type FormState } from "@/app/pm/actions";
import { createGearProposals } from "@/app/tech/request-actions";
import { pushGearReceipt, pushReceipt } from "@/components/receipt";
import GearAddRowForm from "@/components/gear-add-row-form";
import { formatMoney } from "@/lib/locale";
import { type AvailabilityClaim } from "@/lib/availability";
import { areaHref, type Area } from "@/lib/area";
import {
  clampQuantity,
  pickedPayload,
  togglePicked,
  type PickedGear,
} from "@/lib/gear-selection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import AvailabilityClaimLink from "@/components/availability-claim";

export type GearAddRow = {
  key: string;
  asset_id?: string;
  model_id?: string;
  serialized_model_id?: string;
  case_id?: string;
  kit_id?: string;
  label: string;
  sublabel: string | null;
  make: string | null;
  weight_kg: number | null;
  dimensions: string | null;
  day_rate: number | null;
  replacement_cost: number | null;
  /** Count available on this project's dates; null for single assets. */
  free: number | null;
  /** Flight cases show the models/units inside instead of a free count. */
  detail?: string | null;
  /** A flight case with no units cannot be added. */
  emptyCase?: boolean;
  /** Other jobs holding this row's stock, shown under Free. */
  claims?: AvailabilityClaim[];
  /** Units of this model already on the project (serialized group rows). */
  already?: number;
  /** Already on this project and can't be added again. */
  inProject?: boolean;
  fixedQty: boolean;
  maxQty?: number;
  clash: AvailabilityClaim | null;
  /** A pending tech proposal already covers this row. */
  requested?: boolean;
  /** Individual serialized assets shown when the model row expands. */
  children?: {
    key: string;
    asset_id: string;
    label: string;
    requested?: boolean;
  }[];
};

function ProjectHold({
  quantity,
  claim,
  href,
}: {
  quantity: number;
  claim: AvailabilityClaim;
  href: string;
}) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs leading-4 text-muted">
      <span className="font-medium text-ink">{quantity}</span>
      <span>on</span>
      <AvailabilityClaimLink claim={claim} href={href} />
    </span>
  );
}

function CurrentProjectHold({ quantity }: { quantity: number }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs leading-4 text-muted">
      <span className="font-medium text-ink">{quantity}</span>
      <span>in current project</span>
    </span>
  );
}

// Picks live at module scope and mirror to sessionStorage, so they survive
// page turns (the table re-renders per page of rows) and stay put until the
// bulk add or Clear — even if the tab reloads. Each Add gear section keeps
// its own selection key.
type SelectionStore = {
  key: string;
  picked: Record<string, PickedGear>;
};
let selection: SelectionStore = { key: "", picked: {} };
const EMPTY: Record<string, PickedGear> = {};
const listeners = new Set<() => void>();

function storageKey(key: string) {
  return `gear-add:${key}`;
}

function readStored(key: string): Record<string, PickedGear> {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.sessionStorage.getItem(storageKey(key));
    if (!raw) return EMPTY;
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, PickedGear>)
      : EMPTY;
  } catch {
    return EMPTY;
  }
}

function persist(key: string, picked: Record<string, PickedGear>) {
  if (typeof window === "undefined") return;
  try {
    if (Object.keys(picked).length === 0) {
      window.sessionStorage.removeItem(storageKey(key));
    } else {
      window.sessionStorage.setItem(storageKey(key), JSON.stringify(picked));
    }
  } catch {
    // Private mode or full storage: in-memory picks still work this session.
  }
}

function snapshot(key: string): Record<string, PickedGear> {
  if (selection.key !== key) {
    selection = { key, picked: readStored(key) };
  }
  return selection.picked;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function mutate(
  key: string,
  update: (picked: Record<string, PickedGear>) => Record<string, PickedGear>,
) {
  const next = update(snapshot(key));
  selection = { key, picked: next };
  persist(key, next);
  listeners.forEach((listener) => listener());
}

function clearPicked(key: string) {
  selection = { key, picked: {} };
  persist(key, {});
  listeners.forEach((listener) => listener());
}

// The Add gear browser: same table shape as the catalog's model table, with
// tick selection for adding several rows to the project at once.
export default function GearAddTable({
  projectId,
  rows,
  area,
  storeKey = "",
  mode = "add",
  claimHrefBase = "/pm/projects",
}: {
  projectId: string;
  rows: GearAddRow[];
  area: Area;
  /** Keeps picks separate for serialized, bulk and numbered sections. */
  storeKey?: string;
  mode?: "add" | "propose";
  claimHrefBase?: string;
}) {
  const projectHref = (id: string) =>
    areaHref(`${claimHrefBase}/${id}`, area);
  const selectionKey = `${mode === "propose" ? "propose:" : ""}${projectId}:${storeKey}`;
  const picked = useSyncExternalStore(
    subscribe,
    () => snapshot(selectionKey),
    () => EMPTY,
  );
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    async (prev, formData) => {
      const addedKeys = Object.keys(snapshot(selectionKey));
      const result =
        mode === "propose"
          ? await createGearProposals(prev, formData)
          : await addProjectLines(prev, formData);
      if (result?.receipt) {
        if (mode === "propose") pushReceipt(result.receipt);
        else pushGearReceipt(result.receipt);
        clearPicked(selectionKey);
        setQuantities((current) => {
          const next = { ...current };
          for (const key of addedKeys) delete next[key];
          return next;
        });
      }
      return result;
    },
    undefined,
  );

  const quantityTextFor = (row: GearAddRow) =>
    quantities[row.key] ?? String(picked[row.key]?.quantity ?? 1);

  const quantityErrorFor = (row: GearAddRow): string | null => {
    if (row.fixedQty) return null;
    const text = quantityTextFor(row).trim();
    if (text === "") return "Enter a quantity.";
    const value = Number(text);
    if (!Number.isInteger(value) || value < 1) {
      return "Use a whole number of 1 or more.";
    }
    if (row.maxQty != null && value > row.maxQty) {
      return `Only ${row.maxQty} available.`;
    }
    return null;
  };

  const qtyFor = (row: GearAddRow) => {
    const text = quantityTextFor(row).trim();
    const parsed = text === "" ? Number.NaN : Number(text);
    return clampQuantity(
      Number.isFinite(parsed)
        ? parsed
        : (picked[row.key]?.quantity ?? 1),
      row.fixedQty ? 1 : row.maxQty,
    );
  };

  const changeQty = (row: GearAddRow, raw: string) => {
    setQuantities((prev) => ({ ...prev, [row.key]: raw }));
    const text = raw.trim();
    const value = Number(text);
    if (
      row.fixedQty ||
      text === "" ||
      !Number.isInteger(value) ||
      value < 1 ||
      (row.maxQty != null && value > row.maxQty)
    ) {
      return;
    }
    mutate(selectionKey, (current) => {
      if (!current[row.key]) return current;
      return {
        ...current,
        [row.key]: { ...current[row.key], quantity: value },
      };
    });
  };

  // After an add, clear that row's draft so its input goes back to 1.
  const resetRow = (rowKey: string) => {
    setQuantities((prev) => {
      if (!(rowKey in prev)) return prev;
      const next = { ...prev };
      delete next[rowKey];
      return next;
    });
    mutate(selectionKey, (current) => {
      if (!current[rowKey]) return current;
      const next = { ...current };
      delete next[rowKey];
      return next;
    });
  };

  const canAdd = (row: GearAddRow) =>
    !row.clash &&
    !row.inProject &&
    !row.requested &&
    !row.emptyCase &&
    (row.free == null || row.free > 0);
  const addable = rows.filter(canAdd);
  const pageChosen = addable.filter((row) => picked[row.key]).length;
  const allChosen = addable.length > 0 && pageChosen === addable.length;
  const selectedCount = Object.keys(picked).length;
  const pickedAddable = pickedPayload(picked);
  const invalidSelection = rows.some(
    (row) => picked[row.key] && quantityErrorFor(row) !== null,
  );

  const toggle = (row: GearAddRow) =>
    mutate(selectionKey, (current) => {
      const next = togglePicked(current, row, qtyFor(row));
      if (next[row.key] && row.children) {
        for (const child of row.children) delete next[child.key];
      }
      return next;
    });

  const toggleChild = (
    parentKey: string,
    child: { key: string; asset_id: string; label: string },
  ) =>
    mutate(selectionKey, (current) => {
      const next = togglePicked(
        current,
        { key: child.key, asset_id: child.asset_id, fixedQty: true },
        1,
      );
      if (next[child.key]) delete next[parentKey];
      return next;
    });

  const toggleAll = () =>
    mutate(selectionKey, (current) => {
      if (allChosen) {
        const next = { ...current };
        for (const row of addable) {
          delete next[row.key];
          for (const child of row.children ?? []) delete next[child.key];
        }
        return next;
      }
      let next = current;
      for (const row of addable) {
        if (!next[row.key]) {
          next = togglePicked(next, row, qtyFor(row));
          for (const child of row.children ?? []) delete next[child.key];
        }
      }
      return next;
    });

  return (
    <>
      {selectedCount > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-page px-3 py-2">
          <span className="text-sm text-ink">{selectedCount} selected</span>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm"
              type="button"
              onClick={() => clearPicked(selectionKey)}
              className="btn-small"
            >
              Clear
            </Button>
            <form action={formAction}>
              <input type="hidden" name="project_id" value={projectId} />
              <input
                type="hidden"
                name="items"
                value={JSON.stringify(pickedAddable)}
              />
              <Button disabled={pending || invalidSelection}>
                {pending
                  ? mode === "propose"
                    ? "Requesting…"
                    : "Adding…"
                  : mode === "propose"
                    ? "Request selected"
                    : "Add to project"}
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
        <Table className="w-full min-w-[900px] text-sm">
          <TableHeader>
            <TableRow>
              <TableHead className="th w-10">
                <input
                  type="checkbox"
                  checked={allChosen}
                  onChange={toggleAll}
                  aria-label="Select all gear on this page"
                  className="h-4 w-4 accent-brand"
                  ref={(element) => {
                    if (element) {
                      element.indeterminate =
                        pageChosen > 0 && !allChosen;
                    }
                  }}
                />
              </TableHead>
              <TableHead className="th">Model</TableHead>
              <TableHead className="th">Make</TableHead>
              <TableHead className="th">Hire rate / day</TableHead>
              <TableHead className="th min-w-[13rem]">Availability</TableHead>
              <TableHead className="th min-w-[10rem]">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="row-divide">
            {rows.map((row) => (
              <Fragment key={row.key}>
                <TableRow>
                  <TableCell className="td w-10">
                    <input
                      type="checkbox"
                      checked={Boolean(picked[row.key])}
                      onChange={() => toggle(row)}
                      disabled={!canAdd(row)}
                      aria-label={`Select ${row.label}`}
                      className="h-4 w-4 accent-brand"
                    />
                  </TableCell>
                  <TableCell className="td font-medium text-ink">
                    <div className="flex items-start gap-1.5">
                      {row.children && row.children.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpanded((prev) => ({
                              ...prev,
                              [row.key]: !prev[row.key],
                            }))
                          }
                          aria-expanded={Boolean(expanded[row.key])}
                          aria-label={`Show assets in ${row.label}`}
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
                              expanded[row.key] ? "rotate-90" : ""
                            }`}
                          >
                            <path d="m9 18 6-6-6-6" />
                          </svg>
                        </button>
                      )}
                      <span>
                        {row.label}
                        {row.sublabel && (
                          <span className="block text-xs font-normal text-muted">
                            {row.sublabel}
                          </span>
                        )}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="td">{row.make ?? "—"}</TableCell>
                  <TableCell className="td">
                    {row.day_rate != null ? formatMoney(row.day_rate) : "—"}
                  </TableCell>
                  <TableCell className="td min-w-[13rem]">
                    {row.free != null ? (
                      <div className="flex flex-col items-start gap-1">
                        <Badge variant="secondary"
                          className={`badge gap-1.5 ${
                            row.free > 0
                              ? "bg-positive-soft text-positive"
                              : "bg-warning-soft text-warning"
                          }`}
                        >
                          {row.free > 0 ? `${row.free} free` : "0 free"}
                        </Badge>
                        {row.already ? (
                          <CurrentProjectHold quantity={row.already} />
                        ) : null}
                        {row.claims?.map((claim) => (
                          <ProjectHold
                            key={claim.projectId}
                            quantity={claim.quantity}
                            claim={claim}
                            href={projectHref(claim.projectId)}
                          />
                        ))}
                      </div>
                    ) : row.case_id && row.clash ? (
                      <Badge
                        variant="secondary"
                        className="badge gap-1.5 bg-negative-soft text-negative"
                      >
                        On{" "}
                        <AvailabilityClaimLink
                          claim={row.clash}
                          href={projectHref(row.clash.projectId)}
                          className="text-negative decoration-negative/30 hover:decoration-negative"
                        />
                      </Badge>
                    ) : row.case_id ? null : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="td min-w-[10rem] text-right whitespace-nowrap">
                    {row.clash ? (
                      row.case_id ? null : (
                        <Badge variant="secondary" className="badge gap-1.5 bg-negative-soft text-negative">
                          On{" "}
                          <AvailabilityClaimLink
                            claim={row.clash}
                            href={projectHref(row.clash.projectId)}
                            className="text-negative decoration-negative/30 hover:decoration-negative"
                          />
                        </Badge>
                      )
                    ) : row.inProject ? (
                      <Badge variant="secondary" className="badge bg-info-soft text-info">
                        Already in project
                      </Badge>
                    ) : row.requested ? (
                      <Badge variant="secondary" className="badge bg-info-soft text-info">
                        Requested
                      </Badge>
                    ) : row.emptyCase ? (
                      <Badge variant="secondary" className="badge bg-page text-muted">
                        Empty
                      </Badge>
                    ) : row.free === 0 ? null : (
                      <GearAddRowForm
                        projectId={projectId}
                        hidden={
                          row.serialized_model_id
                            ? { serialized_model_id: row.serialized_model_id }
                            : row.case_id
                              ? { case_id: row.case_id }
                              : row.kit_id
                                ? { kit_id: row.kit_id }
                                : row.asset_id
                                ? { asset_id: row.asset_id }
                                : { model_id: row.model_id! }
                        }
                        label={row.label}
                        maxQty={row.maxQty}
                        fixedQty={row.fixedQty}
                        quantityText={quantityTextFor(row)}
                        onQuantityChange={(value) => changeQty(row, value)}
                        validationError={quantityErrorFor(row)}
                        onAdded={() => resetRow(row.key)}
                        mode={mode}
                      />
                    )}
                  </TableCell>
                </TableRow>
                {expanded[row.key] &&
                  row.children?.map((child) => (
                    <TableRow key={child.key} className="hover:bg-row-hover">
                      <TableCell className="td w-10">
                        <input
                          type="checkbox"
                          checked={Boolean(picked[child.key])}
                          onChange={() => toggleChild(row.key, child)}
                          disabled={Boolean(child.requested)}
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
                        {row.make ?? "—"}
                      </TableCell>
                      <TableCell className="td text-muted">
                        {row.day_rate != null ? formatMoney(row.day_rate) : "—"}
                      </TableCell>
                      <TableCell className="td">
                        <Badge variant="secondary" className="badge bg-positive-soft text-positive">
                          available
                        </Badge>
                      </TableCell>
                      <TableCell className="td text-right whitespace-nowrap">
                        {child.requested ? (
                          <Badge variant="secondary" className="badge bg-info-soft text-info">
                            Requested
                          </Badge>
                        ) : (
                          <GearAddRowForm
                            projectId={projectId}
                            hidden={{ asset_id: child.asset_id }}
                            label={child.label}
                            fixedQty
                            quantityText="1"
                            onQuantityChange={() => {}}
                            onAdded={() => resetRow(child.key)}
                            mode={mode}
                          />
                        )}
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
