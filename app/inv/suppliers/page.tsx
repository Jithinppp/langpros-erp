import { createServerClient } from "@/lib/supabase/server";
import ConfirmAction from "@/components/confirm-action";
import { createSupplier, removeSupplier } from "./actions";
import type { Supplier } from "@/lib/types";

export default async function SuppliersPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; edit?: string }>;
}) {
  const { error, edit } = await searchParams;
  const supabase = await createServerClient();

  const { data } = await supabase
    .from("suppliers")
    .select("*")
    .order("name");
  const suppliers = (data ?? []) as Supplier[];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Suppliers</h1>
        <p className="muted mt-1">
          {suppliers.length} {suppliers.length === 1 ? "supplier" : "suppliers"}
          {" · assets pick them by name on import"}
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="card">
        <h2 className="card-title mb-3">Add supplier</h2>
        <form action={createSupplier} className="form-stack">
          <div className="form-grid">
            <label>
              <span className="label">Name</span>
              <input name="name" required maxLength={120} className="input" />
            </label>
            <label>
              <span className="label">Contact</span>
              <input name="contact" maxLength={120} className="input" />
            </label>
          </div>
          <div className="form-grid">
            <label>
              <span className="label">Phone</span>
              <input name="phone" maxLength={60} className="input" />
            </label>
            <label>
              <span className="label">Email</span>
              <input name="email" type="email" maxLength={160} className="input" />
            </label>
          </div>
          <label>
            <span className="label">Notes</span>
            <textarea name="notes" rows={2} maxLength={500} className="input" />
          </label>
          <div className="form-actions">
            <button className="btn-primary">Add supplier</button>
          </div>
        </form>
      </section>

      {suppliers.length > 0 && (
        <section className="card">
          <h2 className="card-title mb-3">All suppliers</h2>
          <ul className="row-divide">
            {suppliers.map((supplier) => (
              <li
                key={supplier.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm text-ink">{supplier.name}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {[
                      supplier.contact,
                      supplier.phone,
                      supplier.email,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </p>
                </div>
                <ConfirmAction
                  action={removeSupplier}
                  hidden={{ id: supplier.id }}
                  trigger="✕"
                  triggerClassName="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                  triggerLabel={`Remove ${supplier.name}`}
                  title={`Remove ${supplier.name}?`}
                  description="Assets naming this supplier keep their reference; the Log keeps the record."
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
