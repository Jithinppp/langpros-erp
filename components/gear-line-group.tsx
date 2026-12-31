"use client";

import { TableRow, TableCell } from "@/components/ui/table";
import { useActionState, useEffect, useState } from "react";
import { removeSerializedGroup, type FormState } from "@/app/pm/actions";
import { pushNamedReceipt } from "@/components/receipt";
import GearRemoveButton from "@/components/gear-remove-button";
import { CloseIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { beginGearSave, endGearSave, useGearBusy } from "@/lib/gear-busy";
import {
  beginOptimisticRemove,
  endOptimisticRemove,
  useHiddenGearLines,
} from "@/lib/gear-optimistic";

export type GearGroupLine = {
  id: string;
  label: string;
  make: string | null;
  scan: string | null;
};

// One collapsed "30 × iDesk" row that expands to the individual serialized
// lines. Every unit underneath keeps its own line and scan state; only the
// display folds them.
export default function GearLineGroup({
  projectId,
  isPM,
  frozen,
  label,
  make,
  lines,
  out,
  back,
}: {
  projectId: string;
  isPM: boolean;
  frozen: boolean;
  label: string;
  make: string | null;
  lines: GearGroupLine[];
  out: number;
  back: number;
}) {
  const [open, setOpen] = useState(false);
  const busy = useGearBusy();
  const hidden = useHiddenGearLines();
  const groupGone = lines.every((l) => hidden.has(l.id));
  const visibleLines = lines.filter((l) => !hidden.has(l.id));
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    async (prev, formData) => {
      const ids = lines.map((l) => l.id);
      beginOptimisticRemove(ids);
      beginGearSave();
      let succeeded = false;
      try {
        const result = await removeSerializedGroup(prev, formData);
        succeeded = Boolean(result?.receipt);
        return result;
      } finally {
        endGearSave();
        if (!succeeded) endOptimisticRemove(ids);
      }
    },
    undefined,
  );

  useEffect(() => {
    if (state?.receipt) pushNamedReceipt("gear-removed", state.receipt);
  }, [state]);

  if (groupGone) return null;

  const idsJson = JSON.stringify(lines.map((l) => l.id));

  return (
    <>
      <TableRow className="align-middle transition-colors hover:bg-row-hover">
        <TableCell className="td w-10">
          <input
            type="checkbox"
            name="line_ids"
            value={idsJson}
            form="gear-bulk-remove-form"
            aria-label={`Select ${lines.length} × ${label}`}
            className="h-4 w-4 accent-brand"
          />
        </TableCell>
        <TableCell className="td font-medium text-ink">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="inline-flex items-start gap-1.5 text-left"
          >
            <span className="-ml-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-soft hover:text-ink">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className={`h-3.5 w-3.5 transition-transform ${
                  open ? "rotate-90" : ""
                }`}
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </span>
            <span>{label}</span>
          </button>
        </TableCell>
        <TableCell className="td text-muted">{make ?? "—"}</TableCell>
        <TableCell className="td">
          <Badge variant="secondary" className="badge bg-page font-mono text-muted">
            ×{lines.length}
          </Badge>
        </TableCell>
        <TableCell className="td">
          {out > 0 || back > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {out > 0 && (
                <Badge variant="secondary" className="badge gap-1.5 bg-info-soft text-info">
                  {out} of {lines.length} out
                </Badge>
              )}
              {back > 0 && (
                <Badge variant="secondary" className="badge gap-1.5 bg-positive-soft text-positive">
                  {back} back
                </Badge>
              )}
            </div>
          ) : (
            <span className="text-muted">None</span>
          )}
        </TableCell>
        <TableCell className="td">
          <div className="flex items-center justify-end gap-1">
            {isPM && !frozen && (
              <form
                action={formAction}
                className="inline-flex flex-col items-end gap-1"
              >
                <input type="hidden" name="project_id" value={projectId} />
                <input type="hidden" name="ids" value={idsJson} />
                <button
                  disabled={pending || busy}
                  aria-label={`Remove ${lines.length} × ${label}`}
                  title={`Remove ${lines.length} × ${label}`}
                  className="icon-action icon-action-danger disabled:opacity-55"
                >
                  <CloseIcon />
                </button>
                {state?.error && (
                  <p role="alert" className="text-right text-xs text-negative">
                    {state.error}
                  </p>
                )}
              </form>
            )}
          </div>
        </TableCell>
      </TableRow>
      {open &&
        visibleLines.map((l) => (
          <TableRow
            key={l.id}
            className="align-middle transition-colors hover:bg-row-hover"
          >
            <TableCell className="td w-10">
              <input
                type="checkbox"
                name="line_ids"
                value={JSON.stringify([l.id])}
                form="gear-bulk-remove-form"
                aria-label={`Select ${l.label}`}
                className="h-4 w-4 accent-brand"
              />
            </TableCell>
            <TableCell className="td pl-8 font-normal text-ink">
              {l.label}
              <span className="mt-0.5 block text-xs text-muted">
                serialized asset
              </span>
            </TableCell>
            <TableCell className="td text-muted">{l.make ?? "—"}</TableCell>
            <TableCell className="td">
              <Badge variant="secondary" className="badge bg-page font-mono text-muted">×1</Badge>
            </TableCell>
            <TableCell className="td">
              {l.scan ? (
                <Badge variant="secondary"
                  className={`badge gap-1.5 ${
                    l.scan === "out" || l.scan.endsWith(" out")
                      ? "bg-info-soft text-info"
                      : "bg-positive-soft text-positive"
                  }`}
                >
                  {l.scan}
                </Badge>
              ) : (
                <span className="text-muted">None</span>
              )}
            </TableCell>
            <TableCell className="td">
              {isPM && !frozen && (
                <div className="flex items-center justify-end gap-1">
                  <GearRemoveButton
                    lineId={l.id}
                    projectId={projectId}
                    label={l.label}
                  />
                </div>
              )}
            </TableCell>
          </TableRow>
        ))}
    </>
  );
}
