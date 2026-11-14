"use client";

import { useActionState, useState } from "react";
import type { Asset, AssetKind, AssetStatus, Condition, Ownership } from "@/lib/types";
import type { AssetFormState } from "./actions";

const KINDS: AssetKind[] = ["serialized", "bulk", "kit"];
const STATUSES: AssetStatus[] = ["available", "checked_out", "in_repair", "retired"];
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
  action: (prev: AssetFormState, formData: FormData) => Promise<AssetFormState>;
  initial?: Asset | null;
  models: Option[];
  locations: Option[];
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [kind, setKind] = useState<AssetKind>(initial?.kind ?? "serialized");

  return (
    <form action={formAction} className="space-y-4">
      {initial && <input type="hidden" name="id" value={initial.id} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Kind</span>
          {initial && <input type="hidden" name="kind" value={kind} />}
          <select
            name="kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as AssetKind)}
            disabled={!!initial}
            className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-500"
          >
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          {initial && (
            <span className="mt-1 block text-xs text-slate-400">
              Kind can&apos;t be changed after creation.
            </span>
          )}
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Name</span>
          <input
            name="name"
            defaultValue={initial?.name ?? ""}
            placeholder="e.g. ULXD2 #1"
            className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Model</span>
          <select
            name="model_id"
            defaultValue={initial?.model_id ?? ""}
            className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm"
          >
            <option value="">— none —</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>

        {kind === "serialized" && (
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">
              Serial number
            </span>
            <input
              name="serial_number"
              defaultValue={initial?.serial_number ?? ""}
              className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm"
            />
          </label>
        )}

        {kind === "bulk" && (
          <>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">
                Quantity
              </span>
              <input
                name="quantity"
                type="number"
                min={0}
                defaultValue={initial?.quantity ?? 0}
                className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">
                Min stock (low-stock alert)
              </span>
              <input
                name="min_stock"
                type="number"
                min={0}
                defaultValue={initial?.min_stock ?? 0}
                className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm"
              />
            </label>
          </>
        )}

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Status</span>
          <select
            name="status"
            defaultValue={initial?.status ?? "available"}
            className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Condition</span>
          <select
            name="condition"
            defaultValue={initial?.condition ?? "good"}
            className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm"
          >
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Ownership</span>
          <select
            name="ownership"
            defaultValue={initial?.ownership ?? "owned"}
            className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm"
          >
            {OWNERSHIPS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Location</span>
          <select
            name="location_id"
            defaultValue={initial?.location_id ?? ""}
            className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm"
          >
            <option value="">— none —</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Vendor</span>
          <input
            name="vendor"
            defaultValue={initial?.vendor ?? ""}
            className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Invoice no</span>
          <input
            name="invoice_no"
            defaultValue={initial?.invoice_no ?? ""}
            className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Case number</span>
          <input
            name="case_number"
            defaultValue={initial?.case_number ?? ""}
            className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Purchase date</span>
          <input
            name="purchase_date"
            type="date"
            defaultValue={initial?.purchase_date ?? ""}
            className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Purchase cost</span>
          <input
            name="purchase_cost"
            type="number"
            step="0.01"
            defaultValue={initial?.purchase_cost ?? ""}
            className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">
            Warranty until
          </span>
          <input
            name="warranty_until"
            type="date"
            defaultValue={initial?.warranty_until ?? ""}
            className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm"
          />
        </label>

        <label className="block text-sm sm:col-span-2">
          <span className="mb-1 block font-medium text-slate-700">Notes</span>
          <textarea
            name="notes"
            rows={2}
            defaultValue={initial?.notes ?? ""}
            className="w-full rounded-md border border-slate-300 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 px-3 py-2 text-sm"
          />
        </label>
      </div>

      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {pending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
