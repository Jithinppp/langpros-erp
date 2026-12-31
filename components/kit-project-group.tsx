"use client";

import { TableRow, TableCell } from "@/components/ui/table";
import { useActionState, useEffect, useState } from "react";
import { removeProjectKit, type FormState } from "@/app/pm/actions";
import { pushNamedReceipt } from "@/components/receipt";
import { CloseIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { beginGearSave, endGearSave, useGearBusy } from "@/lib/gear-busy";
import { useHiddenGearLines, beginOptimisticRemove, endOptimisticRemove } from "@/lib/gear-optimistic";

export type ProjectKitLine = {
  id: string;
  label: string;
  scan: string | null;
};

// One project gear group for a kit: the components are real asset lines
// underneath, while the group row shows the kit name and removes them all.
export default function KitProjectGroup({
  projectId,
  kitId,
  kitName,
  kitCode,
  isPM,
  frozen,
  lines,
  out,
  back,
}: {
  projectId: string;
  kitId: string;
  kitName: string;
  kitCode: string | null;
  isPM: boolean;
  frozen: boolean;
  lines: ProjectKitLine[];
  out: number;
  back: number;
}) {
  const [open, setOpen] = useState(false);
  const busy = useGearBusy();
  const hidden = useHiddenGearLines();
  const visibleLines = lines.filter((line) => !hidden.has(line.id));
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    async (prev, formData) => {
      const ids = lines.map((line) => line.id);
      beginOptimisticRemove(ids);
      beginGearSave();
      let succeeded = false;
      try {
        const result = await removeProjectKit(prev, formData);
        succeeded = Boolean(result?.receipt);
        return result;
      } finally {
        endGearSave();
        if (!succeeded) endOptimisticRemove(ids);
      }
    },
    undefined,
  );
  const lineIdsJson = JSON.stringify(lines.map((line) => line.id));

  useEffect(() => {
    if (state?.receipt) pushNamedReceipt("gear-removed", state.receipt);
  }, [state]);

  if (lines.length > 0 && visibleLines.length === 0) return null;

  return (
    <>
      <TableRow className="align-middle transition-colors hover:bg-row-hover">
        <TableCell className="td w-10">
          <input
            type="checkbox"
            name="line_ids"
            value={lineIdsJson}
            form="gear-bulk-remove-form"
            aria-label={`Select ${kitName} kit`}
            className="h-4 w-4 accent-brand"
          />
        </TableCell>
        <TableCell className="td font-medium text-ink">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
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
            <span>
              {kitName}
              <span className="mt-0.5 block text-xs font-normal text-muted">
                kit{kitCode ? ` · ${kitCode}` : ""} · {lines.length}{" "}
                {lines.length === 1 ? "asset" : "assets"}
              </span>
            </span>
          </button>
        </TableCell>
        <TableCell className="td text-muted">—</TableCell>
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
                <input type="hidden" name="kit_id" value={kitId} />
                <button
                  disabled={pending || busy}
                  aria-label={`Remove ${kitName} kit`}
                  title={`Remove ${kitName} kit`}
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
        visibleLines.map((line) => (
          <TableRow
            key={line.id}
            className="align-middle transition-colors hover:bg-row-hover"
          >
            <TableCell className="td w-10">
              <input
                type="checkbox"
                name="line_ids"
                value={JSON.stringify([line.id])}
                form="gear-bulk-remove-form"
                aria-label={`Select ${line.label}`}
                className="h-4 w-4 accent-brand"
              />
            </TableCell>
            <TableCell className="td pl-8 font-normal text-ink">
              {line.label}
              <span className="mt-0.5 block text-xs font-normal text-muted">
                from kit {kitName}
              </span>
            </TableCell>
            <TableCell className="td text-muted">—</TableCell>
            <TableCell className="td">
              <Badge variant="secondary" className="badge bg-page font-mono text-muted">
                ×1
              </Badge>
            </TableCell>
            <TableCell className="td">
              {line.scan ? (
                <Badge
                  variant="secondary"
                  className={`badge gap-1.5 ${
                    line.scan === "out" || line.scan.endsWith(" out")
                      ? "bg-info-soft text-info"
                      : "bg-positive-soft text-positive"
                  }`}
                >
                  {line.scan}
                </Badge>
              ) : (
                <span className="text-muted">None</span>
              )}
            </TableCell>
            <TableCell className="td" />
          </TableRow>
        ))}
    </>
  );
}
