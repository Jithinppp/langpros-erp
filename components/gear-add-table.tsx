"use client";

import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { useActionState, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addProjectLines, type FormState } from "@/app/pm/actions";
import { pushGearReceipt } from "@/components/receipt";
import LineForm from "@/components/line-form";
import { formatMoney } from "@/lib/locale";
import { type AvailabilityClaim } from "@/lib/availability";
import { areaHref, type Area } from "@/lib/area";
import { formatWhen } from "@/lib/when";
import {
  clampQuantity,
  pickedPayload,
  setPickedQuantity,
  togglePicked,
  type PickedGear,
} from "@/lib/gear-selection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export type GearAddRow = {
  key: string;
  asset_id?: string;
  model_id?: string;
  serialized_model_id?: string;
  label: string;
  sublabel: string | null;
  make: string | null;
  weight_kg: number | null;
  dimensions: string | null;
  day_rate: number | null;
  replacement_cost: number | null;
  /** Count available on this project's dates; null for single assets. */
  free: number | null;
  /** Other jobs holding this row's stock, shown under Free. */
  claims?: AvailabilityClaim[];
  /** Units of this model already on the project (serialized group rows). */
  already?: number;
  /** Already on this project and can't be added again. */
  inProject?: boolean;
  fixedQty: boolean;
  maxQty?: number;
  clash: AvailabilityClaim | null;
};

type GearAddProject = {
  jobId: string;
  eventName: string | null;
  loadIn: string | null;
  loadOut: string | null;
};

function projectTitle({
  eventName,
  jobId,
  loadIn,
  loadOut,
}: {
  eventName: string | null;
  jobId: string;
  loadIn: string | null;
  loadOut: string | null;
}) {
  const dates = [formatWhen(loadIn), formatWhen(loadOut)]
    .filter(Boolean)
    .join(" → ");
  return [eventName ?? "Untitled project", jobId, dates]
    .filter(Boolean)
    .join(" · ");
}

function ProjectHold({
  quantity,
  jobId,
  href,
  title,
}: {
  quantity: number;
  jobId: string;
  href: string;
  title: string;
}) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] leading-4 text-muted">
      <span className="font-medium text-ink">{quantity}</span>
      <span>on</span>
      <Link
        href={href}
        title={title}
        className="font-mono font-medium text-brand underline decoration-brand/30 underline-offset-2 hover:decoration-brand"
      >
        {jobId}
      </Link>
    </span>
  );
}

// Picks live at module scope and mirror to sessionStorage, so they survive
// page turns (the table re-renders per page of rows) and stay put until the
// bulk add or Clear — even if the tab reloads.
type SelectionStore = {
  projectId: string;
  picked: Record<string, PickedGear>;
};
let selection: SelectionStore = { projectId: "", picked: {} };
const EMPTY: Record<string, PickedGear> = {};
const listeners = new Set<() => void>();

function storageKey(projectId: string) {
  return `gear-add:${projectId}`;
}

function readStored(projectId: string): Record<string, PickedGear> {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.sessionStorage.getItem(storageKey(projectId));
    if (!raw) return EMPTY;
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, PickedGear>)
      : EMPTY;
  } catch {
    return EMPTY;
  }
}

function persist(projectId: string, picked: Record<string, PickedGear>) {
  if (typeof window === "undefined") return;
  try {
    if (Object.keys(picked).length === 0) {
      window.sessionStorage.removeItem(storageKey(projectId));
    } else {
      window.sessionStorage.setItem(storageKey(projectId), JSON.stringify(picked));
    }
  } catch {
    // Private mode or full storage: in-memory picks still work this session.
  }
}

function snapshot(projectId: string): Record<string, PickedGear> {
  if (selection.projectId !== projectId) {
    selection = { projectId, picked: readStored(projectId) };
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
  projectId: string,
  update: (picked: Record<string, PickedGear>) => Record<string, PickedGear>,
) {
  const next = update(snapshot(projectId));
  selection = { projectId, picked: next };
  persist(projectId, next);
  listeners.forEach((listener) => listener());
}

function clearPicked(projectId: string) {
  selection = { projectId, picked: {} };
  persist(projectId, {});
  listeners.forEach((listener) => listener());
}

// The Add gear browser: same table shape as the catalog's model table, with
// tick selection for adding several rows to the project at once.
export default function GearAddTable({
  projectId,
  rows,
  area,
  project,
}: {
  projectId: string;
  rows: GearAddRow[];
  area: Area;
  project: GearAddProject;
}) {
  const router = useRouter();
  const projectHref = (id: string) => areaHref(`/pm/projects/${id}`, area);
  const picked = useSyncExternalStore(
    subscribe,
    () => snapshot(projectId),
    () => EMPTY,
  );
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    addProjectLines,
    undefined,
  );

  const qtyFor = (row: GearAddRow) =>
    clampQuantity(
      quantities[row.key] ?? picked[row.key]?.quantity ?? 1,
      row.fixedQty ? 1 : row.maxQty,
    );

  const changeQty = (row: GearAddRow, raw: number) => {
    const next = clampQuantity(
      Number.isFinite(raw) ? raw : 1,
      row.fixedQty ? 1 : row.maxQty,
    );
    setQuantities((prev) => ({ ...prev, [row.key]: next }));
    mutate(projectId, (current) =>
      setPickedQuantity(current, row.key, next, row.fixedQty ? 1 : row.maxQty),
    );
  };

  const canAdd = (row: GearAddRow) =>
    !row.clash && !row.inProject && (row.free == null || row.free > 0);
  const addable = rows.filter(canAdd);
  const pageChosen = addable.filter((row) => picked[row.key]).length;
  const allChosen = addable.length > 0 && pageChosen === addable.length;
  const selectedCount = Object.keys(picked).length;
  const pickedAddable = pickedPayload(picked);

  const toggle = (row: GearAddRow) =>
    mutate(projectId, (current) =>
      togglePicked(current, row, qtyFor(row)),
    );

  const toggleAll = () =>
    mutate(projectId, (current) => {
      if (allChosen) {
        const next = { ...current };
        for (const row of addable) delete next[row.key];
        return next;
      }
      let next = current;
      for (const row of addable) {
        if (!next[row.key]) next = togglePicked(next, row, qtyFor(row));
      }
      return next;
    });

  useEffect(() => {
    if (!state) return;
    if (state.receipt) {
      pushGearReceipt(state.receipt);
      clearPicked(projectId);
    }
    router.refresh();
  }, [state, projectId, router]);

  return (
    <>
      {selectedCount > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-page px-3 py-2">
          <span className="text-sm text-ink">{selectedCount} selected</span>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm"
              type="button"
              onClick={() => clearPicked(projectId)}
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
              <Button disabled={pending} className="btn-primary">
                {pending ? "Adding…" : "Add to project"}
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
              <TableHead className="th">Dimensions</TableHead>
              <TableHead className="th">Hire rate / day</TableHead>
              <TableHead className="th">Replacement cost</TableHead>
              <TableHead className="th min-w-[13rem]">Availability</TableHead>
              <TableHead className="th min-w-[10rem]">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="row-divide">
            {rows.map((row) => (
              <TableRow key={row.key}>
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
                  {row.label}
                  {row.sublabel && (
                    <span className="block text-[11px] font-normal text-muted">
                      {row.sublabel}
                    </span>
                  )}
                </TableCell>
                <TableCell className="td">{row.make ?? "—"}</TableCell>
                <TableCell className="td">{row.dimensions ?? "—"}</TableCell>
                <TableCell className="td">
                  {row.day_rate != null ? formatMoney(row.day_rate) : "—"}
                </TableCell>
                <TableCell className="td">
                  {row.replacement_cost != null
                    ? formatMoney(row.replacement_cost)
                    : "—"}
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
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${
                            row.free > 0 ? "bg-positive" : "bg-warning"
                          }`}
                        />
                        {row.free > 0 ? `${row.free} free` : "0 free"}
                      </Badge>
                      {row.already ? (
                        <ProjectHold
                          quantity={row.already}
                          jobId={project.jobId}
                          href={projectHref(projectId)}
                          title={projectTitle(project)}
                        />
                      ) : null}
                      {row.claims?.map((claim) => (
                        <ProjectHold
                          key={claim.projectId}
                          quantity={claim.quantity}
                          jobId={claim.jobId}
                          href={projectHref(claim.projectId)}
                          title={projectTitle(claim)}
                        />
                      ))}
                    </div>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="td min-w-[10rem] text-right whitespace-nowrap">
                  {row.clash ? (
                    <Badge variant="secondary" className="badge gap-1.5 bg-negative-soft text-negative">
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full bg-negative"
                      />
                      On{" "}
                      <Link
                        href={projectHref(row.clash.projectId)}
                        title={projectTitle(row.clash)}
                        className="font-mono text-negative underline decoration-negative/30 underline-offset-2 hover:decoration-negative"
                      >
                        {row.clash.jobId}
                      </Link>
                    </Badge>
                  ) : row.inProject ? (
                    <Badge variant="secondary" className="badge bg-info-soft text-info">
                      Already in project
                    </Badge>
                  ) : row.free === 0 ? (
                    <Badge variant="secondary" className="badge gap-1.5 bg-warning-soft text-warning">
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full bg-warning"
                      />
                      None free
                    </Badge>
                  ) : (
                    <LineForm
                      projectId={projectId}
                      hidden={
                        row.serialized_model_id
                          ? { serialized_model_id: row.serialized_model_id }
                          : row.asset_id
                            ? { asset_id: row.asset_id }
                            : { model_id: row.model_id! }
                      }
                      label={row.label}
                      maxQty={row.maxQty}
                      fixedQty={row.fixedQty}
                      quantity={qtyFor(row)}
                      onQuantityChange={(value) => changeQty(row, value)}
                    />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
