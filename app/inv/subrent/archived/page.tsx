import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { formatMoney } from "@/lib/locale";
import { formatWhen } from "@/lib/when";
import ArchivedTable from "@/components/archived-table";
import { hardDeleteSubrent } from "../actions";

// Sub-rented items moved out of the live list. Project lines already created
// from them stay in history.
export default async function ArchivedSubrentPage() {
  const supabase = await createServerClient();
  const area = await areaBase();
  const { data, error } = await supabase.rpc("list_archived_subrent");
  const rows = data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Archived sub-rented items</h1>
        <p className="muted mt-1">
          {rows.length} archived {rows.length === 1 ? "item" : "items"}.
          Deleting one here removes the record for good.
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-negative/15 bg-negative-soft px-4 py-3 text-sm text-negative"
        >
          Could not load archived sub-rented items. Has migration 0049 been
          applied?
        </p>
      )}

      {!error && rows.length === 0 ? (
        <p className="card muted">Nothing archived.</p>
      ) : (
        !error && (
          <section className="card">
            <ArchivedTable
              columns={[
                "Model",
                "Category",
                "Qty",
                "Rate",
                "Supplier",
                "Status",
                "Deleted",
              ]}
              noun="item"
              deleteDescription="This removes the archived record for good. Project lines already created from it stay in history. It cannot be undone."
              bulkAction={hardDeleteSubrent}
              refreshHref={areaHref("/inv/subrent/archived", area)}
              rows={rows.map((item) => ({
                id: item.id,
                label: item.model_name ?? "sub-rented item",
                cells: [
                  {
                    content: (
                      <>
                        {item.model_name ?? "—"}
                        {item.make && item.model_name && (
                          <span className="mt-0.5 block text-xs font-normal text-muted">
                            {item.make}
                          </span>
                        )}
                      </>
                    ),
                    className: "font-medium text-ink",
                  },
                  { content: item.category_name ?? "—" },
                  { content: item.quantity },
                  { content: formatMoney(item.rental_rate) },
                  { content: item.supplier_name ?? "—" },
                  { content: item.status },
                  {
                    content: formatWhen(item.deleted_at) ?? "—",
                    className: "whitespace-nowrap text-muted",
                  },
                ],
              }))}
            />
          </section>
        )
      )}
    </div>
  );
}
