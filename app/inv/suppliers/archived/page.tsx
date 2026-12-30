import { createServerClient } from "@/lib/supabase/server";
import { formatWhen } from "@/lib/when";
import ArchivedTable from "@/components/archived-table";

// Suppliers moved out of the live list. Archived rows keep their name on
// purchases and sub-rents and stay here for history.
export default async function ArchivedSuppliersPage() {
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("list_archived_suppliers");
  const rows = data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title mt-1">Archived suppliers</h1>
        <p className="muted mt-1">
          {rows.length} archived {rows.length === 1 ? "supplier" : "suppliers"}.
          Archived records stay here for history.
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-negative/15 bg-negative-soft px-4 py-3 text-sm text-negative"
        >
          Could not load archived suppliers.
        </p>
      )}

      {!error && rows.length === 0 ? (
        <p className="card muted">Nothing archived.</p>
      ) : (
        !error && (
          <section className="card">
            <ArchivedTable
              columns={["Supplier", "Email", "Website", "Deleted"]}
              rows={rows.map((supplier) => ({
                id: supplier.id,
                label: supplier.name ?? "supplier",
                cells: [
                  {
                    content: supplier.name ?? "—",
                    className: "font-medium text-ink",
                  },
                  { content: supplier.email ?? "—" },
                  { content: supplier.website ?? "—" },
                  {
                    content: formatWhen(supplier.deleted_at) ?? "—",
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
