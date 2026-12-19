"use client";

import { useState, type ReactNode } from "react";
import ConfirmAction from "@/components/confirm-action";
import { TrashIcon } from "@/components/icons";

type Result = { error?: string; receipt?: string };

type Cell = { content: ReactNode; className?: string };

// Archived rows with tick selection for permanent bulk delete, like the
// suppliers and models lists.
export default function ArchivedTable({
  columns,
  rows,
  bulkAction,
  refreshHref,
  noun,
  deleteDescription,
}: {
  columns: string[];
  rows: { id: string; label: string; cells: Cell[] }[];
  bulkAction: (formData: FormData) => Promise<Result | void>;
  refreshHref: string;
  noun: string;
  deleteDescription: string;
}) {
  const [selected, setSelected] = useState<string[]>([]);

  const present = new Set(rows.map((row) => row.id));
  const chosen = selected.filter((id) => present.has(id));
  const allChosen = rows.length > 0 && chosen.length === rows.length;

  const toggle = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );

  return (
    <>
      {chosen.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-page px-3 py-2">
          <span className="text-sm text-ink">{chosen.length} selected</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelected([])}
              className="btn-small"
            >
              Clear
            </button>
            <ConfirmAction
              action={bulkAction}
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
              triggerLabel={`Permanently delete ${chosen.length} selected ${noun}${chosen.length === 1 ? "" : "s"}`}
              title={`Permanently delete ${chosen.length} ${noun}${chosen.length === 1 ? "" : "s"}?`}
              description={deleteDescription}
              confirmLabel="Delete permanently"
            />
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-b border-line">
            <tr>
              <th className="th w-12">
                <input
                  type="checkbox"
                  checked={allChosen}
                  onChange={() =>
                    setSelected(allChosen ? [] : rows.map((row) => row.id))
                  }
                  aria-label={`Select all archived ${noun}s`}
                  className="h-4 w-4 accent-brand"
                  ref={(element) => {
                    if (element) {
                      element.indeterminate = chosen.length > 0 && !allChosen;
                    }
                  }}
                />
              </th>
              {columns.map((label) => (
                <th key={label} className="th">
                  {label}
                </th>
              ))}
              <th className="th">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="row-divide">
            {rows.map((row) => (
              <tr
                key={row.id}
                className="transition-colors hover:bg-row-hover"
              >
                <td className="td w-12">
                  <input
                    type="checkbox"
                    checked={chosen.includes(row.id)}
                    onChange={() => toggle(row.id)}
                    aria-label={`Select ${row.label}`}
                    className="h-4 w-4 accent-brand"
                  />
                </td>
                {row.cells.map((cell, index) => (
                  <td
                    key={index}
                    className={cell.className ? `td ${cell.className}` : "td"}
                  >
                    {cell.content}
                  </td>
                ))}
                <td className="td text-right whitespace-nowrap">
                  <ConfirmAction
                    action={bulkAction}
                    hidden={{ ids: row.id }}
                    trigger={
                      <>
                        <TrashIcon />
                        Delete permanently
                      </>
                    }
                    triggerClassName="btn-small text-negative hover:bg-negative-soft"
                    triggerLabel={`Permanently delete ${row.label}`}
                    title={`Permanently delete ${row.label}?`}
                    description={deleteDescription}
                    confirmLabel="Delete permanently"
                    toast="removed"
                    refreshHref={refreshHref}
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
