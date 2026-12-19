"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { removeSerializedGroup, type FormState } from "@/app/pm/actions";
import { pushNamedReceipt } from "@/components/receipt";
import GearRemoveButton from "@/components/gear-remove-button";
import { CloseIcon } from "@/components/icons";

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
  const router = useRouter();
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    removeSerializedGroup,
    undefined,
  );

  useEffect(() => {
    if (!state) return;
    if (state.receipt) pushNamedReceipt("gear-removed", state.receipt);
    router.refresh();
  }, [state, router]);

  const idsJson = JSON.stringify(lines.map((l) => l.id));

  return (
    <>
      <tr className="align-middle transition-colors hover:bg-row-hover">
        <td className="td font-medium text-ink">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="inline-flex items-center gap-1.5 text-left"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform ${
                open ? "rotate-90" : ""
              }`}
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
            {lines.length} × {label}
          </button>
        </td>
        <td className="td text-muted">{make ?? "—"}</td>
        <td className="td">
          <span className="badge bg-page font-mono text-muted">
            ×{lines.length}
          </span>
        </td>
        <td className="td">
          {out > 0 || back > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {out > 0 && (
                <span className="badge gap-1.5 bg-brand-soft text-brand">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-brand"
                  />
                  {out} of {lines.length} out
                </span>
              )}
              {back > 0 && (
                <span className="badge gap-1.5 bg-positive-soft text-positive">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-positive"
                  />
                  {back} back
                </span>
              )}
            </div>
          ) : (
            <span className="text-muted">—</span>
          )}
        </td>
        <td className="td">
          <div className="flex items-center justify-end gap-1">
            {isPM && !frozen && (
              <form
                action={formAction}
                className="inline-flex flex-col items-end gap-1"
              >
                <input type="hidden" name="project_id" value={projectId} />
                <input type="hidden" name="ids" value={idsJson} />
                <button
                  disabled={pending}
                  aria-label={`Remove ${lines.length} × ${label}`}
                  title={`Remove ${lines.length} × ${label}`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-negative-soft hover:text-negative disabled:opacity-50"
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
        </td>
      </tr>
      {open &&
        lines.map((l) => (
          <tr
            key={l.id}
            className="align-middle transition-colors hover:bg-row-hover"
          >
            <td className="td pl-8 font-medium text-ink">{l.label}</td>
            <td className="td text-muted">{l.make ?? "—"}</td>
            <td className="td">
              <span className="badge bg-page font-mono text-muted">×1</span>
            </td>
            <td className="td">
              {l.scan ? (
                <span
                  className={`badge gap-1.5 ${
                    l.scan === "out" || l.scan.endsWith(" out")
                      ? "bg-brand-soft text-brand"
                      : "bg-positive-soft text-positive"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${
                      l.scan === "out" || l.scan.endsWith(" out")
                        ? "bg-brand"
                        : "bg-positive"
                    }`}
                  />
                  {l.scan}
                </span>
              ) : (
                <span className="text-muted">—</span>
              )}
            </td>
            <td className="td">
              {isPM && !frozen && (
                <div className="flex items-center justify-end gap-1">
                  <GearRemoveButton
                    lineId={l.id}
                    projectId={projectId}
                    label={l.label}
                  />
                </div>
              )}
            </td>
          </tr>
        ))}
    </>
  );
}
