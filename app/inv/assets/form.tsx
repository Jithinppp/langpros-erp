"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type {
  Asset,
  AssetKind,
  AssetStatus,
  Condition,
  Ownership,
} from "@/lib/types";
import type { AssetFormState } from "./actions";

const KINDS: AssetKind[] = ["serialized", "bulk", "kit"];
const STATUSES: AssetStatus[] = [
  "available",
  "checked_out",
  "in_repair",
  "retired",
];
const CONDITIONS: Condition[] = ["excellent", "good", "fair", "poor"];
const OWNERSHIPS: Ownership[] = ["owned", "subrental", "client"];

type Option = { id: string; name: string };

export default function AssetForm({
  action,
  initial,
  models,
  locations,
  submitLabel,
}: {
  action: (
    prev: AssetFormState,
    formData: FormData,
  ) => Promise<AssetFormState>;
  initial?: Asset | null;
  models: Option[];
  locations: Option[];
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [kind, setKind] = useState<AssetKind>(initial?.kind ?? "serialized");

  return (
    <form action={formAction} className="space-y-6">
      {initial && <input type="hidden" name="id" value={initial.id} />}

      <div className="space-y-4">
        <p className="section-label">Basics</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className="label">Kind</span>
            {initial && <input type="hidden" name="kind" value={kind} />}
            <select
              name="kind"
              value={kind}
              onChange={(event) => setKind(event.target.value as AssetKind)}
              disabled={!!initial}
              className="input capitalize"
            >
              {KINDS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            {initial && (
              <span className="mt-1.5 block text-xs text-slate-400">
                Kind can&apos;t be changed after creation.
              </span>
            )}
          </label>

          <label>
            <span className="label">Name</span>
            <input
              name="name"
              defaultValue={initial?.name ?? ""}
              placeholder="e.g. ULXD2 #1"
              className="input"
            />
          </label>

          <label>
            <span className="label">Model</span>
            <select
              name="model_id"
              defaultValue={initial?.model_id ?? ""}
              className="input"
            >
              <option value="">— none —</option>
              {models.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name}
                </option>
              ))}
            </select>
          </label>

          {kind === "serialized" && (
            <label>
              <span className="label">Serial number</span>
              <input
                name="serial_number"
                defaultValue={initial?.serial_number ?? ""}
                className="input"
              />
            </label>
          )}

          {kind === "bulk" && (
            <>
              <label>
                <span className="label">Quantity</span>
                <input
                  name="quantity"
                  type="number"
                  min={0}
                  defaultValue={initial?.quantity ?? 0}
                  className="input"
                />
              </label>
              <label>
                <span className="label">Min stock (low-stock alert)</span>
                <input
                  name="min_stock"
                  type="number"
                  min={0}
                  defaultValue={initial?.min_stock ?? 0}
                  className="input"
                />
              </label>
            </>
          )}
        </div>
      </div>

      <div className="space-y-4 border-t border-slate-100 pt-6">
        <p className="section-label">Status & location</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className="label">Status</span>
            <select
              name="status"
              defaultValue={initial?.status ?? "available"}
              className="input capitalize"
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="label">Condition</span>
            <select
              name="condition"
              defaultValue={initial?.condition ?? "good"}
              className="input capitalize"
            >
              {CONDITIONS.map((condition) => (
                <option key={condition} value={condition}>
                  {condition}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="label">Ownership</span>
            <select
              name="ownership"
              defaultValue={initial?.ownership ?? "owned"}
              className="input capitalize"
            >
              {OWNERSHIPS.map((ownership) => (
                <option key={ownership} value={ownership}>
                  {ownership}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="label">Location</span>
            <select
              name="location_id"
              defaultValue={initial?.location_id ?? ""}
              className="input"
            >
              <option value="">— none —</option>
              {locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="space-y-4 border-t border-slate-100 pt-6">
        <p className="section-label">Purchase & documents</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className="label">Vendor</span>
            <input
              name="vendor"
              defaultValue={initial?.vendor ?? ""}
              className="input"
            />
          </label>

          <label>
            <span className="label">Invoice no</span>
            <input
              name="invoice_no"
              defaultValue={initial?.invoice_no ?? ""}
              className="input"
            />
          </label>

          <label>
            <span className="label">Case number</span>
            <input
              name="case_number"
              defaultValue={initial?.case_number ?? ""}
              className="input"
            />
          </label>

          <label>
            <span className="label">Purchase date</span>
            <input
              name="purchase_date"
              type="date"
              defaultValue={initial?.purchase_date ?? ""}
              className="input"
            />
          </label>

          <label>
            <span className="label">Purchase cost</span>
            <input
              name="purchase_cost"
              type="number"
              step="0.01"
              defaultValue={initial?.purchase_cost ?? ""}
              className="input"
            />
          </label>

          <label>
            <span className="label">Warranty until</span>
            <input
              name="warranty_until"
              type="date"
              defaultValue={initial?.warranty_until ?? ""}
              className="input"
            />
          </label>
        </div>
      </div>

      <div className="border-t border-slate-100 pt-6">
        <label>
          <span className="label">Notes</span>
          <textarea
            name="notes"
            rows={3}
            defaultValue={initial?.notes ?? ""}
            className="input"
          />
        </label>
      </div>

      {state?.error && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {state.error}
        </p>
      )}

      <div className="flex items-center gap-3 border-t border-slate-100 pt-6">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Saving…" : submitLabel}
        </button>
        <Link href="/inv/assets" className="btn-ghost">
          Cancel
        </Link>
      </div>
    </form>
  );
}
