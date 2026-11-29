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
                      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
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
                          <p className="mt-1 text-sm">{category}</p>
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
                          <p className="mt-1 text-sm">
                            {formatMoney(item.rental_rate)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            Rented from
                          </p>
                          <p className="mt-1 text-sm">{supplierName}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            Status
                          </p>
                          <p className="mt-1">
                            <span className={`badge ${statusStyle}`}>
                              {item.status}
                            </span>
                          </p>
                        </div>
                        <div className="sm:col-span-2">
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            Industry details
                          </p>
                          <p className="mt-1 text-sm italic text-muted">
                            {item.industry_details ?? "—"}
                          </p>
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
