"use client";

import { useActionState } from "react";
import {
  createSubrentItem,
  updateSubrentItem,
  type SubrentFormState,
} from "@/app/inv/subrent/actions";
import { subrentFormSchema } from "@/lib/forms";
import { useFormValidation } from "@/lib/use-form-validation";
import FieldError from "@/components/field-error";
import ModelPicker from "@/components/model-picker";
import { useCloseOnSaved, useEntityModal } from "@/components/entity-modal";

type CategoryOption = { id: string; path: string };

export default function SubrentFields({
  item,
  categories,
  suppliers,
}: {
  item?: {
    id: string;
    model_id: string;
    category_id: string | null;
    quantity: number;
    rental_rate: number | null;
    supplier_id: string | null;
    industry_details: string | null;
    status: string;
  };
  categories: CategoryOption[];
  suppliers: { id: string; name: string }[];
}) {
  const { close } = useEntityModal();
  const [state, formAction, pending] = useActionState<
    SubrentFormState,
    FormData
  >(item ? updateSubrentItem : createSubrentItem, undefined);
  const form = useFormValidation(subrentFormSchema, {
    model_id: item?.model_id ?? "",
    quantity: String(item?.quantity ?? 1),
    rental_rate: String(item?.rental_rate ?? ""),
    supplier_id: item?.supplier_id ?? "",
    industry_details: item?.industry_details ?? "",
    status: item?.status ?? "active",
  });

  useCloseOnSaved(state, item ? "Item saved" : "Item added");

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!form.valid()) event.preventDefault();
      }}
      className="form-stack"
    >
      {item && <input type="hidden" name="id" value={item.id} />}

      <ModelPicker
        name="model_id"
        label="Model (catalog)"
        categories={categories}
        defaultValue={item?.model_id ?? null}
        defaultCategoryId={item?.category_id ?? null}
      />
      <p className="mt-1 text-xs text-muted">
        Pick a category above, then choose the catalog model.
      </p>

      <div className="form-grid">
        <label>
          <span className="label">Quantity</span>
          <input
            {...form.bind("quantity")}
            name="quantity"
            type="number"
            min={1}
            max={100000}
            className="input"
          />
          <FieldError error={form.errors.quantity} />
        </label>
        <label>
          <span className="label">Rental rate</span>
          <input
            {...form.bind("rental_rate")}
            name="rental_rate"
            type="number"
            step="0.01"
            min={0}
            className="input"
          />
          <FieldError error={form.errors.rental_rate} />
          <p className="mt-0.5 text-xs text-muted">
            Rate charged for this sub-rented line.
          </p>
        </label>
      </div>

      <div className="form-grid">
        <label>
          <span className="label">Rented from (supplier)</span>
          <select
            {...form.bind("supplier_id")}
            name="supplier_id"
            className="input select"
          >
            <option value="">— pick a supplier —</option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </select>
          <FieldError error={form.errors.supplier_id} />
        </label>
        <label>
          <span className="label">Industry details</span>
          <input
            {...form.bind("industry_details")}
            name="industry_details"
            maxLength={1000}
            placeholder="e.g. PA rental for corporate events"
            className="input"
          />
          <FieldError error={form.errors.industry_details} />
          <p className="mt-0.5 text-xs text-muted">
            Notes on how this sub-rented gear is used in the industry.
          </p>
        </label>
      </div>

      <div className="form-grid">
        <label>
          <span className="label">Status</span>
          <select
            {...form.bind("status")}
            name="status"
            className="input select"
          >
            <option value="active">Active</option>
            <option value="depleted">Depleted</option>
            <option value="returned">Returned</option>
          </select>
        </label>
      </div>

      {state?.error && <p role="alert" className="text-sm text-negative">{state.error}</p>}

      <div className="form-actions">
        <button type="button" onClick={close} className="btn-ghost">
          Cancel
        </button>
        <button
          disabled={pending || Object.keys(form.errors).length > 0}
          className="btn-primary"
        >
          {pending ? "Saving…" : item ? "Save item" : "Add item"}
        </button>
      </div>
    </form>
  );
}
