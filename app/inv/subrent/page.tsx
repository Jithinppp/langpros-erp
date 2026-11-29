"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import ConfirmAction from "@/components/confirm-action";
import ModelPicker from "@/components/model-picker";
import {
  createSubrentItem,
  deleteSubrentItem,
  type SubrentFormState,
  updateSubrentItem,
} from "@/app/inv/subrent/actions";

type SupplierOption = { id: string; name: string };

type SubrentRow = {
  id: string;
  model_id: string;
  quantity: number;
  rental_rate: number | null;
  supplier_id: string | null;
  industry_details: string | null;
  status: string;
  models: { name: string | null; make: string | null; category_id: string | null } | null;
  suppliers: { name: string | null } | null;
};

function money(value: number | null) {
  return value != null ? `$${value.toFixed(2)}` : "—";
}

export default async function SubRentPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { error, ok } = await searchParams;
  const router = useRouter();

  const supabase = await createServerClient();
  const [{ data: categories }, { data: suppliers }, { data: rows }] =
    await Promise.all([
      supabase.from("categories").select("id, parent_id, name").order("name"),
      supabase.from("suppliers").select("id, name").order("name"),
      supabase
        .from("subrent_inventory")
        .select(
          "*, models(name, make, category_id), suppliers(name)",
        )
        .order("created_at", { ascending: false }),
    ]);

  const catById = new Map(
    (categories ?? []).map((row) => [row.id, row]),
  );
  const catLabel = (id: string | null) => {
    if (!id) return "—";
    const row = catById.get(id);
    if (!row) return "—";
    const parent = row.parent_id ? catById.get(row.parent_id) : null;
    return parent ? `${parent.name} · ${row.name}` : row.name;
  };

  const items = (rows ?? []) as unknown as SubrentRow[];

  const [createState, createAction, createPending] = useActionState<
    SubrentFormState,
    FormData
  >(createSubrentItem, undefined);
  const [editState, editAction, editPending] = useActionState<
    SubrentFormState,
    FormData
  >(updateSubrentItem, undefined);

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Sub-rented gear</h1>
        <p className="muted mt-1">
          Equipment rented in from suppliers/vendors. Add it from the catalog,
          then assign it to projects from the project gear list.
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {ok && (
        <p className="rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {ok}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* New sub-rented item form */}
        <section className="card lg:col-span-2">
          <h2 className="card-title mb-3">Add sub-rented item</h2>
          <form action={createAction} className="form-stack" id="subrent-form">
            <p className="section-label">Basics</p>
            <input
              type="hidden"
              name="status"
              defaultValue="active"
            />
            <ModelPicker
              name="model_id"
              label="Model (catalog)"
              categories={
                (categories ?? []).map((category) => ({
                  id: category.id,
                  path: catLabel(category.id),
                }))
              }
            />
            <div className="form-grid">
              <label>
                <span className="label">Quantity</span>
                <input
                  name="quantity"
                  type="number"
                  min={1}
                  max={100000}
                  defaultValue={1}
                  placeholder="e.g. 4"
                  required
                  className="input"
                />
              </label>
              <label>
                <span className="label">Rental rate</span>
                <input
                  name="rental_rate"
                  type="number"
                  step="0.01"
                  min={0}
                  defaultValue=""
                  placeholder="e.g. 45.00 per day"
                  className="input"
                />
                <p className="mt-0.5 text-xs text-muted">
                  Rate charged for this sub-rented line.
                </p>
              </label>
            </div>

            <div className="form-grid">
              <label>
                <span className="label">Rented from (supplier)</span>
                <select
                  name="supplier_id"
                  className="input select"
                >
                  <option value="">— pick a supplier —</option>
                  {suppliers?.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="label">Industry details</span>
                <input
                  name="industry_details"
                  maxLength={1000}
                  placeholder="e.g. PA rental for corporate events"
                  className="input"
                />
                <p className="mt-0.5 text-xs text-muted">
                  Notes on how this sub-rented gear is used in the industry.
                </p>
              </label>
            </div>

            <div className="form-actions">
              <Link href="/inv/subrent" className="btn-ghost">
                Cancel
              </Link>
              <button
                type="submit"
                disabled={createPending}
                className="btn-primary"
              >
                {createPending ? "Adding…" : "Add sub-rented item"}
              </button>
            </div>
            {createState?.error && (
              <p className="text-right text-xs text-red-700">
                {createState.error}
              </p>
            )}
          </form>
        </section>

        {/* List of existing sub-rented items */}
        <section className="card lg:col-span-1">
          <h2 className="card-title mb-3">Sub-rented inventory</h2>
          {items.length === 0 ? (
            <p className="muted py-2">No sub-rented items yet.</p>
          ) : (
            <ul className="row-divide">
              {items.map((item) => {
                const modelName =
                  item.models?.name ?? item.models?.make ?? "—";
                const supplierName = item.suppliers?.name ?? "—";
                return (
                  <li
                    key={item.id}
                    className="flex flex-col gap-2 py-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink">
                          {modelName}
                        </p>
                        <p className="text-xs text-muted">
                          {catLabel(item.models?.category_id ?? null)} · qty{" "}
                          {item.quantity}
                        </p>
                      </div>
                      <span
                        className={`badge ${
                          item.status === "active"
                            ? "bg-emerald-50 text-emerald-700"
                            : item.status === "depleted"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-page text-muted"
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted">
                      <span>Rented from {supplierName}</span>
                      <span>· {money(item.rental_rate)}</span>
                    </div>
                    {item.industry_details && (
                      <p className="text-xs italic text-muted">
                        {item.industry_details}
                      </p>
                    )}
                    <form
                      action={editAction}
                      className="flex flex-wrap gap-2"
                    >
                      <input type="hidden" name="id" value={item.id} />
                      <input
                        name="quantity"
                        type="number"
                        min={1}
                        defaultValue={item.quantity}
                        className="input w-20"
                      />
                      <input
                        name="rental_rate"
                        type="number"
                        step="0.01"
                        min={0}
                        defaultValue={item.rental_rate ?? ""}
                        className="input w-24"
                      />
                      <select
                        name="supplier_id"
                        className="input select w-32"
                      >
                        <option value="">
                          — supplier —
                        </option>
                        {suppliers?.map((supplier) => (
                          <option
                            key={supplier.id}
                            value={supplier.id}
                            selected={supplier.id === item.supplier_id}
                          >
                            {supplier.name}
                          </option>
                        ))}
                      </select>
                      <select name="status" className="input select w-28">
                        <option value="active" selected={item.status === "active"}>
                          active
                        </option>
                        <option value="depleted" selected={item.status === "depleted"}>
                          depleted
                        </option>
                        <option value="returned" selected={item.status === "returned"}>
                          returned
                        </option>
                      </select>
                      <input
                        name="industry_details"
                        defaultValue={item.industry_details ?? ""}
                        className="input w-40"
                      />
                      <button
                        type="submit"
                        disabled={editPending}
                        className="btn-primary btn-sm shrink-0"
                      >
                        Save
                      </button>
                    </form>
                    <ConfirmAction
                      action={deleteSubrentItem}
                      hidden={{ id: item.id }}
                      trigger="Delete"
                      triggerClassName="btn-outline-danger btn-sm"
                      triggerLabel="Delete"
                      title={`Delete sub-rented ${modelName}?`}
                      description="Removes this sub-rented item. Project lines already created from it stay in history."
                    />
                    {editState?.error && (
                      <p className="text-right text-xs text-red-700">
                        {editState.error}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
