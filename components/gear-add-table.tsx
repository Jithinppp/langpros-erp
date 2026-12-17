"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { addProjectLines, type FormState } from "@/app/pm/actions";
import { pushGearReceipt } from "@/components/receipt";
import LineForm from "@/components/line-form";
import { formatMoney } from "@/lib/locale";

export type GearAddRow = {
  key: string;
  asset_id?: string;
  model_id?: string;
  label: string;
  sublabel: string | null;
  make: string | null;
  weight_kg: number | null;
  dimensions: string | null;
  day_rate: number | null;
  replacement_cost: number | null;
  /** Count available on this project's dates; null for single assets. */
  free: number | null;
  fixedQty: boolean;
  maxQty?: number;
  clash: string | null;
};

// The Add gear browser: same table shape as the catalog's model table, with
// tick selection for adding several rows to the project at once.
export default function GearAddTable({
  projectId,
  rows,
}: {
  projectId: string;
  rows: GearAddRow[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    addProjectLines,
    undefined,
  );

  const present = new Set(rows.map((row) => row.key));
  const chosen = selected.filter((key) => present.has(key));
  const addable = rows.filter((row) => !row.clash);
  const allChosen =
    addable.length > 0 && addable.every((row) => chosen.includes(row.key));

  const toggle = (key: string) =>
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );

  useEffect(() => {
    if (!state) return;
    if (state.receipt) pushGearReceipt(state.receipt);
    router.refresh();
  }, [state, router]);

  const picked = addable.filter((row) => chosen.includes(row.key));
  const payload = JSON.stringify(
    picked.map((row) =>
      row.asset_id ? { asset_id: row.asset_id } : { model_id: row.model_id },
    ),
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
            <form action={formAction}>
              <input type="hidden" name="project_id" value={projectId} />
              <input type="hidden" name="items" value={payload} />
              <button disabled={pending} className="btn-primary">
                {pending ? "Adding…" : "Add to project"}
              </button>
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
        <table className="w-full min-w-[900px] text-sm">
          <thead className="border-b border-line">
            <tr>
              <th className="th w-10">
                <input
                  type="checkbox"
                  checked={allChosen}
                  onChange={() =>
                    setSelected(
                      allChosen ? [] : addable.map((row) => row.key),
                    )
                  }
                  aria-label="Select all gear"
                  className="h-4 w-4 accent-brand"
                  ref={(element) => {
                    if (element) {
                      element.indeterminate =
                        chosen.length > 0 && !allChosen;
                    }
                  }}
                />
              </th>
              <th className="th">Model</th>
              <th className="th">Make</th>
              <th className="th">Weight</th>
              <th className="th">Dimensions</th>
              <th className="th">Hire rate / day</th>
              <th className="th">Replacement cost</th>
              <th className="th">Free</th>
              <th className="th">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="row-divide">
            {rows.map((row) => (
              <tr key={row.key} className="transition-colors hover:bg-soft/70">
                <td className="td w-10">
                  <input
                    type="checkbox"
                    checked={chosen.includes(row.key)}
                    onChange={() => toggle(row.key)}
                    disabled={Boolean(row.clash)}
                    aria-label={`Select ${row.label}`}
                    className="h-4 w-4 accent-brand"
                  />
                </td>
                <td className="td font-medium text-ink">
                  {row.label}
                  {row.sublabel && (
                    <span className="block text-[11px] font-normal text-muted">
                      {row.sublabel}
                    </span>
                  )}
                </td>
                <td className="td">{row.make ?? "—"}</td>
                <td className="td">
                  {row.weight_kg != null ? `${row.weight_kg} kg` : "—"}
                </td>
                <td className="td">{row.dimensions ?? "—"}</td>
                <td className="td">
                  {row.day_rate != null ? formatMoney(row.day_rate) : "—"}
                </td>
                <td className="td">
                  {row.replacement_cost != null
                    ? formatMoney(row.replacement_cost)
                    : "—"}
                </td>
                <td className="td">
                  {row.free != null ? (
                    <span
                      className={`badge ${
                        row.free > 0
                          ? "bg-page text-muted"
                          : "bg-warning-soft text-warning"
                      }`}
                    >
                      {row.free}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="td text-right whitespace-nowrap">
                  {row.clash ? (
                    <span className="badge bg-negative-soft text-negative">
                      On {row.clash}
                    </span>
                  ) : (
                    <LineForm
                      projectId={projectId}
                      hidden={
                        row.asset_id
                          ? { asset_id: row.asset_id }
                          : { model_id: row.model_id! }
                      }
                      maxQty={row.maxQty}
                      fixedQty={row.fixedQty}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
