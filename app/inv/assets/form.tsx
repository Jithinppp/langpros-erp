"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { Button } from "@/components/ui/button";

const KINDS: AssetKind[] = ["serialized", "bulk"];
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
  const [purchaseMode, setPurchaseMode] = useState<
    "none" | "existing" | "new"
  >(() => {
    if (initial?.purchase_id) return "existing";
    if (purchases.length === 0) return "new";
    return "none";
  });

  return (
    <form id="asset-form" action={formAction} className="space-y-6">
      {initial && <input type="hidden" name="id" value={initial.id} />}

      <div className="form-stack">
        <p className="section-label">Basics</p>
        <div className="form-grid">
          <div>
            <span className="label">Kind</span>
            {initial && <input type="hidden" name="kind" value={kind} />}
            <SelectMenu
              name="kind"
              ariaLabel="Kind"
              value={kind}
              onChange={(event) => setKind(event.target.value as AssetKind)}
              disabled={!!initial}
              capitalize
              options={KINDS.map((option) => ({ value: option, label: option }))}
            />
            {initial && (
              <span className="mt-1.5 block text-xs text-muted">
                Kind can&apos;t be changed after creation.
              </span>
            )}
          </div>

          <label>
            <span className="label">Name</span>
            <Input
              name="name"
              defaultValue={initial?.name ?? ""}
              placeholder="e.g. ULXD2 #1"
              maxLength={120}
              required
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
              <Input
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
            <Input
              name="barcode"
              defaultValue={initial?.barcode ?? ""}
              placeholder="e.g. 5012345678900"
              maxLength={80}
              className="input"
            />
          </label>

          <label>
            <span className="label">Supplier serial</span>
            <Input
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
                <Input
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
                <Input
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
          <div>
            <span className="label">Status</span>
            <SelectMenu
              name="status"
              ariaLabel="Status"
              defaultValue={initial?.status ?? "available"}
              capitalize
              options={STATUSES.map((status) => ({ value: status, label: status }))}
            />
            {initial?.status === "checked_out" && (
              <span className="mt-1 block text-xs text-muted">
                Status stays checked out until the gear is returned.
              </span>
            )}
          </div>

          <div>
            <span className="label">Condition</span>
            <SelectMenu
              name="condition"
              ariaLabel="Condition"
              defaultValue={initial?.condition ?? "good"}
              capitalize
              options={CONDITIONS.map((condition) => ({ value: condition, label: condition }))}
            />
          </div>

          <div>
            <span className="label">Ownership</span>
            <SelectMenu
              name="ownership"
              ariaLabel="Ownership"
              defaultValue={initial?.ownership ?? "owned"}
              capitalize
              options={OWNERSHIPS.filter((o) => o !== "subrental").map((ownership) => ({
                value: ownership,
                label: ownership,
              }))}
            />
          </div>

          <div>
            <span className="label">Location</span>
            <SelectMenu
              name="location_id"
              ariaLabel="Location"
              defaultValue={initial?.location_id ?? ""}
              options={[
                { value: "", label: "— none —" },
                ...locations.map((location) => ({
                  value: location.id,
                  label: location.name,
                })),
              ]}
            />
          </div>
        </div>
      </div>

      <div className="form-section">
        <p className="section-label">Purchase &amp; documents</p>
        <div
          role="group"
          aria-label="Purchase invoice"
          className="flex flex-wrap gap-2"
        >
          <button
            type="button"
            aria-pressed={purchaseMode === "none"}
            className={purchaseMode === "none" ? "pill-active" : "pill"}
            onClick={() => setPurchaseMode("none")}
          >
            No purchase
          </button>
          {purchases.length > 0 && (
            <button
              type="button"
              aria-pressed={purchaseMode === "existing"}
              className={purchaseMode === "existing" ? "pill-active" : "pill"}
              onClick={() => setPurchaseMode("existing")}
            >
              Existing invoice
            </button>
          )}
          <button
            type="button"
            aria-pressed={purchaseMode === "new"}
            className={purchaseMode === "new" ? "pill-active" : "pill"}
            onClick={() => setPurchaseMode("new")}
          >
            New purchase
          </button>
        </div>

        {purchaseMode === "existing" && (
          <div>
            <span className="label">Invoice</span>
            <SelectMenu
              name="purchase_id"
              ariaLabel="Existing invoice"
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

        {purchaseMode === "new" && (
          <div className="form-grid">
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
              <Input
                name="purchase_supplier_new"
                maxLength={120}
                placeholder="Type a name to add it"
                className="input"
              />
            </label>

            <label>
              <span className="label">Invoice no</span>
              <Input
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
              <Input
                name="purchase_total"
                type="number"
                step="0.01"
                min={0}
                placeholder="0.00"
                className="input"
              />
            </label>
          </div>
        )}

        <div className="form-grid">
          <label>
            <span className="label">Case number</span>
            <Input
              name="case_number"
              defaultValue={initial?.case_number ?? ""}
              placeholder="e.g. FLC-00042"
              maxLength={60}
              className="input"
            />
          </label>

          <label>
            <span className="label">Purchase cost</span>
            <Input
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
      </div>

      <div className="pt-6">
        <label>
          <span className="label">Notes</span>
          <Textarea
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
          <Button variant="secondary" type="button" onClick={onCancel}>
            Cancel
          </Button>
        ) : (
          <Link href={cancelHref} className="btn-ghost">
            Cancel
          </Link>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
