import { createServerClient } from "@/lib/supabase/server";
import ConfirmAction from "@/components/confirm-action";
import DetailEditModal, { AddModal } from "@/components/entity-modal";
import SubrentFields from "@/components/subrent-fields";
import { deleteSubrentItem } from "@/app/inv/subrent/actions";
import { formatMoney } from "@/lib/locale";
import DetailGrid from "@/components/detail-grid";

type SubrentRow = {
  id: string;
  model_id: string;
  quantity: number;
  rental_rate: number | null;
  supplier_id: string | null;
  industry_details: string | null;
  status: string;
  models: {
    name: string | null;
    make: string | null;
    category_id: string | null;
  } | null;
  suppliers: { name: string | null } | null;
};

const STATUS_STYLES: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700",
  depleted: "bg-amber-50 text-amber-700",
  returned: "bg-page text-muted",
};

// Shared by /inv/subrent and /pm/subrent. INV can also remove entries; PMs
// can read, add and edit (the RLS policies allow no PM delete).
export default async function SubrentPage({
  canDelete,
  sectionLabel = "Inventory",
}: {
  canDelete: boolean;
  sectionLabel?: string;
}) {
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

  const catById = new Map((categories ?? []).map((row) => [row.id, row]));
  const catLabel = (id: string | null) => {
    if (!id) return "—";
    const row = catById.get(id);
    if (!row) return "—";
    const parent = row.parent_id ? catById.get(row.parent_id) : null;
    return parent ? `${parent.name} · ${row.name}` : row.name;
  };

  const items = (rows ?? []) as unknown as SubrentRow[];
  const categoryOptions = (categories ?? []).map((category) => ({
    id: category.id,
    path: catLabel(category.id),
  }));
  const supplierOptions = (suppliers ?? []) as { id: string; name: string }[];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">{sectionLabel}</p>
        <h1 className="page-title mt-1">Sub-rented gear</h1>
        <p className="muted mt-1">
          {items.length} {items.length === 1 ? "item" : "items"} rented in from
          suppliers/vendors. Add it from the catalog, then assign it to projects
          from the project gear list.
        </p>
      </div>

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
            categories={categoryOptions}
            suppliers={supplierOptions}
          />
        </AddModal>
      </div>

      {items.length === 0 ? (
        <div className="card">
          <p className="muted">No sub-rented items yet.</p>
        </div>
      ) : (
        <section className="card overflow-x-auto p-0">
          <div className="min-w-[860px]">
            <div className="grid grid-cols-[1.5fr_1.1fr_0.55fr_0.75fr_1.1fr_0.75fr_4.5rem] items-center bg-page text-sm">
              <span className="px-4 py-2 font-medium">Model</span>
              <span className="px-4 py-2 font-medium">Category</span>
              <span className="px-4 py-2 font-medium">Qty</span>
              <span className="px-4 py-2 font-medium">Rate</span>
              <span className="px-4 py-2 font-medium">Supplier</span>
              <span className="px-4 py-2 font-medium">Status</span>
              <span />
            </div>
            {items.map((item) => {
              const modelName =
                item.models?.name ?? item.models?.make ?? "—";
              const supplierName = item.suppliers?.name ?? "—";
              const category = catLabel(item.models?.category_id ?? null);
              const statusStyle =
                STATUS_STYLES[item.status] ?? "bg-page text-muted";
              return (
                <div
                  key={item.id}
                  className="grid grid-cols-[1.5fr_1.1fr_0.55fr_0.75fr_1.1fr_0.75fr_4.5rem] items-center border-t border-line"
                >
                  <DetailEditModal
                    wrapperClassName="contents"
                    triggerClassName="col-span-6"
                    title={modelName}
                    trigger={
                      <div className="grid grid-cols-[1.5fr_1.1fr_0.55fr_0.75fr_1.1fr_0.75fr] items-center transition-colors hover:bg-soft/70">
                        <div className="min-w-0 px-4 py-2.5">
                          <p className="truncate font-medium text-ink">
                            {modelName}
                          </p>
                          {item.models?.make && item.models.name && (
                            <p className="mt-0.5 truncate text-xs text-muted">
                              {item.models.make}
                            </p>
                          )}
                        </div>
                        <p className="min-w-0 truncate px-4 text-xs text-muted">
                          {category}
                        </p>
                        <p className="px-4 text-xs text-muted">
                          {item.quantity}
                        </p>
                        <p className="min-w-0 truncate px-4 text-xs text-muted">
                          {formatMoney(item.rental_rate)}
                        </p>
                        <p className="min-w-0 truncate px-4 text-xs text-muted">
                          {supplierName}
                        </p>
                        <div className="px-4">
                          <span className={`badge ${statusStyle}`}>
                            {item.status}
                          </span>
                        </div>
                      </div>
                    }
                    detail={
                      <DetailGrid
                        rows={[
                          {
                            label: "Model",
                            value:
                              [item.models?.make, item.models?.name]
                                .filter(Boolean)
                                .join(" ") || "—",
                            icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" /></svg>,
                          },
                          { label: "Category", value: category, icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01" /></svg> },
                          { label: "Quantity", value: item.quantity, icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M4 4h16v16H4zM4 9h16M9 4v16" /></svg> },
                          { label: "Rental rate", value: formatMoney(item.rental_rate), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg> },
                          { label: "Rented from", value: supplierName, icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4M9 9h1M9 13h1M9 17h1" /></svg> },
                          { label: "Status", value: <span className={`badge ${statusStyle}`}>{item.status}</span>, icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4L12 14.01l-3-3" /></svg> },
                          { label: "Industry details", value: item.industry_details ?? "—", icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8" /></svg> },
                        ]}
                      />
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
                        categories={categoryOptions}
                        suppliers={supplierOptions}
                      />
                    }
                  />
                  {canDelete && (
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
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
