import { createServerClient } from "@/lib/supabase/server";
import ConfirmAction from "@/components/confirm-action";
import DetailEditModal, { AddModal } from "@/components/entity-modal";
import SubrentFields from "@/components/subrent-fields";
import { deleteSubrentItem } from "@/app/inv/subrent/actions";
import { formatMoney } from "@/lib/locale";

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
  return formatMoney(value);
}

export default async function SubRentPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createServerClient();
  const [{ data: categories }, { data: suppliers }, { data: rows }] =
    await Promise.all([
      supabase.from("categories").select("id, parent_id, name").order("name"),
      supabase.from("suppliers").select("id, name").order("name"),
      supabase
        .from("subrent_inventory")
        .select("*, models(name, make, category_id), suppliers(name)")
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

      <div className="flex justify-end">
        <AddModal
          title="Add sub-rented item"
          trigger={
            <span className="btn-primary">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
                className="h-4 w-4"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
              Add item
            </span>
          }
        >
          <SubrentFields
            categories={
              (categories ?? []).map((category) => ({
                id: category.id,
                path: catLabel(category.id),
              }))
            }
            suppliers={(suppliers ?? []) as { id: string; name: string }[]}
          />
        </AddModal>
      </div>

      {items.length === 0 ? (
        <div className="card">
          <p className="muted">No sub-rented items yet.</p>
        </div>
      ) : (
        <section className="card overflow-x-auto p-0">
          <div className="min-w-[680px]">
            <div className="grid grid-cols-[1.4fr_1fr_0.8fr_1fr_0.9fr_4.5rem] items-center bg-page text-sm">
              <span className="px-4 py-2 font-medium">Model</span>
              <span className="px-4 py-2 font-medium">Category</span>
              <span className="px-4 py-2 font-medium">Qty</span>
              <span className="px-4 py-2 font-medium">Rate</span>
              <span className="px-4 py-2 font-medium">Supplier</span>
              <span />
            </div>
            {items.map((item) => {
              const modelName =
                item.models?.name ?? item.models?.make ?? "—";
              const supplierName = item.suppliers?.name ?? "—";
              return (
                <div
                  key={item.id}
                  className="grid grid-cols-[1.4fr_1fr_0.8fr_1fr_0.9fr_4.5rem] items-center border-t border-line"
                >
                  <DetailEditModal
                    wrapperClassName="contents"
                    triggerClassName="col-span-4"
                    title={modelName}
                    trigger={
                      <div
                        className="grid grid-cols-[1.4fr_1fr_0.8fr_1fr] items-center transition-colors hover:bg-soft/70"
                      >
                        <div className="min-w-0 px-4 py-2.5">
                          <p className="truncate font-medium text-ink">
                            {modelName}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-muted">
                            {catLabel(item.models?.category_id ?? null)} · qty{" "}
                            {item.quantity}
                          </p>
                        </div>
                        <p className="min-w-0 truncate px-4 text-xs text-muted">
                          {catLabel(item.models?.category_id ?? null)}
                        </p>
                        <p className="min-w-0 truncate px-4 text-xs text-muted">
                          {item.quantity}
                        </p>
                        <p className="min-w-0 truncate px-4 text-xs text-muted">
                          {money(item.rental_rate)}
                        </p>
                        <p className="px-4 text-xs text-muted">
                          {supplierName}
                        </p>
                      </div>
                    }
                    detail={
                      <div className="space-y-4">
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            Model
                          </p>
                          <p className="mt-1 text-sm">
                            {[item.models?.make, item.models?.name]
                              .filter(Boolean)
                              .join(" ") || "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            Category
                          </p>
                          <p className="mt-1 text-sm">
                            {catLabel(item.models?.category_id ?? null)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            Quantity
                          </p>
                          <p className="mt-1 text-sm">{item.quantity}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            Rental rate
                          </p>
                          <p className="mt-1 text-sm">{money(item.rental_rate)}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            Rented from
                          </p>
                          <p className="mt-1 text-sm">{supplierName}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            Industry details
                          </p>
                          <p className="mt-1 text-sm italic text-muted">
                            {item.industry_details ?? "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            Status
                          </p>
                          <p className="mt-1 text-sm">{item.status}</p>
                        </div>
                      </div>
                    }
                    edit={
                      <SubrentFields
                        item={{
                          id: item.id,
                          model_id: item.model_id,
                          category_id: item.models?.category_id ?? null,
                          quantity: item.quantity,
                          rental_rate: item.rental_rate,
                          supplier_id: item.supplier_id,
                          industry_details: item.industry_details,
                          status: item.status,
                        }}
                        categories={
                          (categories ?? []).map((category) => ({
                            id: category.id,
                            path: catLabel(category.id),
                          }))
                        }
                        suppliers={
                          (suppliers ?? []) as { id: string; name: string }[]
                        }
                      />
                    }
                  />
                  <div className="flex items-center justify-end py-2 pr-4">
                    <ConfirmAction
                      action={deleteSubrentItem}
                      hidden={{ id: item.id }}
                      trigger={
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.7"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          className="h-4 w-4"
                        >
                          <path d="M3 6h18" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                          <path d="M10 11v6" />
                          <path d="M14 11v6" />
                        </svg>
                      }
                      triggerClassName="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                      triggerLabel={`Delete ${modelName}`}
                      title={`Remove ${modelName}?`}
                      description="Removes this sub-rented item. Project lines already created from it stay in history."
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
