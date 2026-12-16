import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { AddModal } from "@/components/entity-modal";
import SupplierFields from "@/components/supplier-fields";
import SupplierList from "@/components/supplier-list";
import type { Supplier } from "@/lib/types";
import { PlusIcon } from "@/components/icons";

// The suppliers list, shared by the INV page (manage) and the PM tab
// (read-only: no add, no edit, no remove — the RLS allows INV writes only).
export default async function SuppliersView({
  canManage,
  basePath = "/inv/suppliers",
}: {
  canManage: boolean;
  /** Where the remove action returns to. */
  basePath?: string;
}) {
  const supabase = await createServerClient();

  const { data } = await fetchAllRows<Supplier>((from, to) =>
    supabase
      .from("suppliers")
      .select("*")
      .order("name")
      .order("id")
      .range(from, to),
  );
  const suppliers = data;

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">{canManage ? "Inventory" : "Projects"}</p>
        <h1 className="page-title mt-1">Suppliers</h1>
        <p className="muted mt-1">
          {suppliers.length} {suppliers.length === 1 ? "supplier" : "suppliers"}
          {canManage
            ? " · assets pick them by name on import"
            : " · who you buy and sub-rent from"}
        </p>
      </div>

      {canManage && (
        <div className="flex justify-end">
          <AddModal
            title="Add supplier"
            trigger={
              <span className="btn-primary">
                <PlusIcon />
                Add supplier
              </span>
            }
          >
            <SupplierFields />
          </AddModal>
        </div>
      )}

      {suppliers.length === 0 ? (
        <div className="card">
          <p className="muted">
            {canManage
              ? "No suppliers yet — every vendor name on an imported asset becomes one automatically."
              : "No suppliers recorded yet."}
          </p>
        </div>
      ) : (
        <section className="card overflow-x-auto p-0">
          <SupplierList
            suppliers={suppliers}
            canManage={canManage}
            basePath={basePath}
          />
        </section>
      )}
    </div>
  );
}
