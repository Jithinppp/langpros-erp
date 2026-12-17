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
import ModelPicker from "@/components/model-picker";
import DateField from "@/components/date-field";
import SelectMenu from "@/components/select-menu";
import type { AssetFormState } from "./actions";

const KINDS: AssetKind[] = ["serialized", "bulk", "kit"];
const STATUSES: AssetStatus[] = [
  "available",
  "checked_out",
  "in_repair",
  "retired",
  "missing",
];
const CONDITIONS: Condition[] = ["excellent", "good", "fair", "poor"];
const OWNERSHIPS: Ownership[] = ["owned", "subrental", "client"];

type Option = { id: string; name: string };

export default function AssetForm({
  action,
  initial,
  categories,
  modelCategoryId,
  modelName,
  locations,
  suppliers,
  purchases,
  submitLabel,
  cancelHref = "/inv/assets",
  onCancel,
  initialKind,
}: {
  action: (
    prev: AssetFormState,
    formData: FormData,
  ) => Promise<AssetFormState>;
  initial?: Asset | null;
  categories: { id: string; path: string }[];
  modelCategoryId?: string | null;
  modelName?: string | null;
  locations: Option[];
  suppliers: Option[];
  /** Recent invoices plus this asset's own, already formatted. */
  purchases: { id: string; label: string }[];
  submitLabel: string;
  cancelHref?: string;
  onCancel?: () => void;
  initialKind?: AssetKind;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [kind, setKind] = useState<AssetKind>(
    initial?.kind ?? initialKind ?? "serialized",
  );

  return (
    <form id="asset-form" action={formAction} className="space-y-6">
      {initial && <input type="hidden" name="id" value={initial.id} />}

      <div className="form-stack">
        <p className="section-label">Basics</p>
        <div className="form-grid">
          <label>
            <span className="label">Kind</span>
            {initial && <input type="hidden" name="kind" value={kind} />}
            <select
              name="kind"
              value={kind}
              onChange={(event) => setKind(event.target.value as AssetKind)}
              disabled={!!initial}
              className="input select capitalize"
            >
              {KINDS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            {initial && (
              <span className="mt-1.5 block text-xs text-muted">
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
              maxLength={120}
              className="input"
            />
          </label>

        </div>

        <ModelPicker
          categories={categories}
          defaultValue={initial?.model_id ?? null}
          defaultLabel={modelName ?? null}
          defaultCategoryId={modelCategoryId ?? null}
        />

        <div className="form-grid">
          {kind === "serialized" && (
            <label>
              <span className="label">Serial number</span>
              <input
                name="serial_number"
                defaultValue={initial?.serial_number ?? ""}
                placeholder="e.g. SN-123456"
                maxLength={80}
                className="input"
              />
            </label>
          )}

          <label>
            <span className="label">Barcode</span>
            <input
              name="barcode"
              defaultValue={initial?.barcode ?? ""}
              placeholder="e.g. 5012345678900"
              maxLength={80}
              className="input"
            />
          </label>

          <label>
            <span className="label">Supplier serial</span>
            <input
              name="supplier_serial"
              defaultValue={initial?.supplier_serial ?? ""}
              placeholder="e.g. vendor SN"
              maxLength={80}
              className="input"
            />
          </label>

          {kind === "bulk" && (
            <>
              <label>
                <span className="label">Quantity</span>
                <input
                  name="quantity"
                  type="number"
                  min={0}
                  max={100000}
                  defaultValue={initial?.quantity ?? 0}
                  placeholder="e.g. 20"
                  className="input"
                />
              </label>
              <label>
                <span className="label">Min stock (low-stock alert)</span>
                <input
                  name="min_stock"
                  type="number"
                  min={0}
                  max={100000}
                  defaultValue={initial?.min_stock ?? 0}
                  placeholder="e.g. 10"
                  className="input"
                />
              </label>
            </>
          )}
        </div>
      </div>

      <div className="form-section">
        <p className="section-label">Status & location</p>
        <div className="form-grid">
          <label>
            <span className="label">Status</span>
            <select
              name="status"
              defaultValue={initial?.status ?? "available"}
              className="input select capitalize"
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
            {initial?.status === "checked_out" && (
              <span className="mt-1 block text-xs text-muted">
                Status stays checked out until the gear is returned.
              </span>
            )}
          </label>

          <label>
            <span className="label">Condition</span>
            <select
              name="condition"
              defaultValue={initial?.condition ?? "good"}
              className="input select capitalize"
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
              className="input select capitalize"
            >
              {OWNERSHIPS.filter((o) => o !== "subrental").map(
                (ownership) => (
                  <option key={ownership} value={ownership}>
                    {ownership}
                  </option>
                ),
              )}
            </select>
          </label>

          <label>
            <span className="label">Location</span>
            <select
              name="location_id"
              defaultValue={initial?.location_id ?? ""}
              className="input select"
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

      <div className="form-section">
        <p className="section-label">Purchase & documents</p>
        <div className="form-grid">
          {purchases.length > 0 && (
            <div>
              <span className="label">Add to an existing invoice</span>
              <SelectMenu
                name="purchase_id"
                ariaLabel="Add to an existing invoice"
                defaultValue={initial?.purchase_id ?? ""}
                options={[
                  { value: "", label: "— none —" },
                  ...purchases.map((purchase) => ({
                    value: purchase.id,
                    label: purchase.label,
                  })),
                ]}
              />
            </div>
          )}

          <div>
            <span className="label">Supplier / vendor</span>
            <SelectMenu
              name="purchase_supplier_id"
              ariaLabel="Supplier / vendor"
              defaultValue=""
              options={[
                { value: "", label: "— none —" },
                ...suppliers.map((supplier) => ({
                  value: supplier.id,
                  label: supplier.name,
                })),
              ]}
            />
          </div>

          <label>
            <span className="label">Or new supplier / vendor</span>
            <input
              name="purchase_supplier_new"
              maxLength={120}
              placeholder="Type a name to add it"
              className="input"
            />
          </label>

          <label>
            <span className="label">Invoice no</span>
            <input
              name="purchase_invoice"
              placeholder="e.g. INV-2026-041"
              maxLength={60}
              className="input"
            />
          </label>

          <label>
            <span className="label">Purchase date</span>
            <DateField name="purchase_date" type="date" />
          </label>

          <label>
            <span className="label">Invoice total</span>
            <input
              name="purchase_total"
              type="number"
              step="0.01"
              min={0}
              placeholder="0.00"
              className="input"
            />
          </label>

          <label>
            <span className="label">Case number</span>
            <input
              name="case_number"
              defaultValue={initial?.case_number ?? ""}
              placeholder="e.g. FLC-00042"
              maxLength={60}
              className="input"
            />
          </label>

          <label>
            <span className="label">Purchase cost</span>
            <input
              name="purchase_cost"
              type="number"
              step="0.01"
              min={0}
              defaultValue={initial?.purchase_cost ?? ""}
              placeholder="0.00"
              className="input"
            />
          </label>

          <label>
            <span className="label">Warranty until</span>
            <DateField
              name="warranty_until"
              type="date"
              defaultValue={initial?.warranty_until ?? ""}
            />
          </label>
        </div>
        <p className="muted mt-2 text-[13px]">
          Pick an existing invoice, or fill the fields to record a new one.
          Leave both blank to skip. A new supplier name is added to Suppliers.
        </p>
      </div>

      <div className="pt-6">
        <label>
          <span className="label">Notes</span>
          <textarea
            name="notes"
            rows={3}
            maxLength={2000}
            defaultValue={initial?.notes ?? ""}
            placeholder="Faults, accessories, anything the next person should know"
            className="input"
          />
        </label>
      </div>

      {state?.error && (
        <p role="alert" className="rounded-lg border border-negative/15 bg-negative-soft px-4 py-3 text-sm text-negative">
          {state.error}
        </p>
      )}

      <div className="form-actions">
        {onCancel ? (
          <button type="button" onClick={onCancel} className="btn-ghost">
            Cancel
          </button>
        ) : (
          <Link href={cancelHref} className="btn-ghost">
            Cancel
          </Link>
        )}
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
