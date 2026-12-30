"use client";

import { useState } from "react";
import { TableRow, TableCell } from "@/components/ui/table";
import GearRemoveButton from "@/components/gear-remove-button";
import LineEditor from "@/components/line-editor";
import { Badge } from "@/components/ui/badge";
import { useHiddenGearLines } from "@/lib/gear-optimistic";

export type NumberedGroupCase = {
  lineId: string;
  caseId: string;
  code: string;
  name: string;
  quantity: number;
  out: number;
  back: number;
};

export type NumberedGroupLooseLine = {
  id: string;
  quantity: number;
  notes: string | null;
  out: number;
  back: number;
};

// A numbered-unit model folded across its flight cases and any loose count
// line: one "Bosch LBB ×150" row that expands to the cases underneath.
export default function NumberedModelGroup({
  projectId,
  isPM,
  frozen,
  label,
  make,
  total,
  free,
  short,
  cases,
  looseLines,
  out,
  back,
}: {
  projectId: string;
  isPM: boolean;
  frozen: boolean;
  label: string;
  make: string | null;
  total: number;
  free: number;
  short: number;
  cases: NumberedGroupCase[];
  looseLines: NumberedGroupLooseLine[];
  out: number;
  back: number;
}) {
  const expandable = cases.length > 0 || looseLines.length > 1;
  const hidden = useHiddenGearLines();
  const selectionIds = JSON.stringify([
    ...cases.map((caseRow) => caseRow.lineId),
    ...looseLines.map((line) => line.id),
  ]);
  const [open, setOpen] = useState(false);
  const single = !expandable ? (looseLines[0] ?? null) : null;
  const looseTotal = looseLines.reduce((sum, line) => sum + line.quantity, 0);
  const subtitle = [
    cases.length > 0
      ? `${cases.length} flight ${cases.length === 1 ? "case" : "cases"}`
      : null,
    looseLines.length > 0 && cases.length > 0
      ? `${looseTotal} loose`
      : null,
  ]
    .filter(Boolean)
    .join(" + ");

  const allIds = [...cases.map((c) => c.lineId), ...looseLines.map((l) => l.id)];
  if (allIds.length > 0 && allIds.every((id) => hidden.has(id))) return null;
  const visibleCases = cases.filter((c) => !hidden.has(c.lineId));
  const visibleLoose = looseLines.filter((l) => !hidden.has(l.id));

  const scanBadges = (row: { out: number; back: number }, qty: number) => {
    if (row.out === 0 && row.back === 0) {
      return <span className="text-muted">None</span>;
    }
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {row.out > 0 && (
          <Badge variant="secondary" className="badge gap-1.5 bg-info-soft text-info">
            {row.out} of {qty} out
          </Badge>
        )}
        {row.back > 0 && (
          <Badge variant="secondary" className="badge gap-1.5 bg-positive-soft text-positive">
            {row.back} back
          </Badge>
        )}
      </div>
    );
  };

  return (
    <>
      <TableRow className="align-middle transition-colors hover:bg-row-hover">
        <TableCell className="td w-10">
          <input
            type="checkbox"
            name="line_ids"
            value={selectionIds}
            form="gear-bulk-remove-form"
            aria-label={`Select ${label}`}
            className="h-4 w-4 accent-brand"
          />
        </TableCell>
        <TableCell className="td font-medium text-ink">
          {expandable ? (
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
                {label}
                {subtitle && (
                  <span className="mt-0.5 block text-xs font-normal text-muted">
                    {subtitle}
                  </span>
                )}
              </span>
            </button>
          ) : (
            <>
              {label}
              {single?.notes && (
                <span className="mt-0.5 block text-xs font-normal text-muted">
                  {single.notes}
                </span>
              )}
            </>
          )}
        </TableCell>
        <TableCell className="td text-muted">{make ?? "—"}</TableCell>
        <TableCell className="td">
          <Badge variant="secondary" className="badge bg-page font-mono text-muted">
            ×{total}
          </Badge>
        </TableCell>
        <TableCell className="td">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant="secondary"
              className={`badge gap-1.5 ${
                short > 0
                  ? "bg-warning-soft text-warning"
                  : "bg-positive-soft text-positive"
              }`}
            >
              {short > 0 ? `short ${short} — sub-rent the rest` : `${free} free`}
            </Badge>
            {out > 0 && (
              <Badge variant="secondary" className="badge gap-1.5 bg-info-soft text-info">
                {out} of {total} out
              </Badge>
            )}
            {back > 0 && (
              <Badge variant="secondary" className="badge gap-1.5 bg-positive-soft text-positive">
                {back} back
              </Badge>
            )}
          </div>
        </TableCell>
        <TableCell className="td">
          {single ? (
            <div className="flex items-center justify-end gap-1">
              {isPM && !frozen && (
                <>
                  <LineEditor
                    line={{
                      id: single.id,
                      project_id: projectId,
                      label,
                      quantity: single.quantity,
                      notes: single.notes,
                      subrent: false,
                    }}
                  />
                  <GearRemoveButton
                    lineId={single.id}
                    projectId={projectId}
                    label={label}
                  />
                </>
              )}
            </div>
          ) : null}
        </TableCell>
      </TableRow>

      {expandable &&
        open &&
        visibleCases.map((caseRow) => (
          <TableRow
            key={`case:${caseRow.lineId}:${caseRow.caseId}`}
            className="align-middle transition-colors hover:bg-row-hover"
          >
            <TableCell className="td w-10">
              <input
                type="checkbox"
                name="line_ids"
                value={JSON.stringify([caseRow.lineId])}
                form="gear-bulk-remove-form"
                aria-label={`Select ${caseRow.code} ${caseRow.name}`}
                className="h-4 w-4 accent-brand"
              />
            </TableCell>
            <TableCell className="td pl-8 font-normal text-ink">
              <span className="font-mono text-[13px]">{caseRow.code}</span>
              {caseRow.name && (
                <span className="text-muted"> {caseRow.name}</span>
              )}
              <span className="mt-0.5 block text-xs font-normal text-muted">
                flight case
              </span>
            </TableCell>
            <TableCell className="td text-muted">—</TableCell>
            <TableCell className="td">
              <Badge variant="secondary" className="badge bg-page font-mono text-muted">
                ×{caseRow.quantity}
              </Badge>
            </TableCell>
            <TableCell className="td">
              {scanBadges(caseRow, caseRow.quantity)}
            </TableCell>
            <TableCell className="td">
              {isPM && !frozen && (
                <div className="flex items-center justify-end gap-1">
                  <GearRemoveButton
                    lineId={caseRow.lineId}
                    projectId={projectId}
                    label={`${caseRow.code} ${caseRow.name}`.trim()}
                  />
                </div>
              )}
            </TableCell>
          </TableRow>
        ))}

      {expandable &&
        open &&
        visibleLoose.map((line) => (
          <TableRow
            key={`loose:${line.id}`}
            className="align-middle transition-colors hover:bg-row-hover"
          >
            <TableCell className="td w-10">
              <input
                type="checkbox"
                name="line_ids"
                value={JSON.stringify([line.id])}
                form="gear-bulk-remove-form"
                aria-label={`Select ${label} loose count`}
                className="h-4 w-4 accent-brand"
              />
            </TableCell>
            <TableCell className="td pl-8 font-normal text-ink">
              {label}
              <span className="mt-0.5 block text-xs font-normal text-muted">
                loose count
                {line.notes ? ` · ${line.notes}` : ""}
              </span>
            </TableCell>
            <TableCell className="td text-muted">{make ?? "—"}</TableCell>
            <TableCell className="td">
              <Badge variant="secondary" className="badge bg-page font-mono text-muted">
                ×{line.quantity}
              </Badge>
            </TableCell>
            <TableCell className="td">
              {scanBadges(line, line.quantity)}
            </TableCell>
            <TableCell className="td">
              {isPM && !frozen && (
                <div className="flex items-center justify-end gap-1">
                  <LineEditor
                    line={{
                      id: line.id,
                      project_id: projectId,
                      label,
                      quantity: line.quantity,
                      notes: line.notes,
                      subrent: false,
                    }}
                  />
                  <GearRemoveButton
                    lineId={line.id}
                    projectId={projectId}
                    label={label}
                  />
                </div>
              )}
            </TableCell>
          </TableRow>
        ))}
    </>
  );
}
