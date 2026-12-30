import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { formatWhen } from "@/lib/when";
import ArchivedTable from "@/components/archived-table";

type ArchivedUnit = {
  id: string;
  code: string;
  serial_number: string | null;
  deleted_at: string | null;
  models: { name: string | null; make: string | null } | null;
  locations: { name: string | null } | null;
  purchases: { invoice_no: string | null } | null;
};

// Numbered units removed from the live list. Archive keeps the record for history.
export default async function ArchivedUnitsPage() {
  const supabase = await createServerClient();
  const { data: rows, error } = await fetchAllRows<ArchivedUnit>(
    (from, to) =>
      supabase
        .from("numbered_units")
        .select(
          "id, code, serial_number, deleted_at, models(name, make), locations(name), purchases(invoice_no)",
        )
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false })
        .order("id")
        .range(from, to),
  );
  const loadError = error ? "Could not load archived units." : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title mt-1">Archived units</h1>
        <p className="muted mt-1">
          {rows.length} archived {rows.length === 1 ? "unit" : "units"}.
          Archived records stay here for history.
        </p>
      </div>

      {loadError && (
        <p
          role="alert"
          className="rounded-lg border border-negative/15 bg-negative-soft px-4 py-3 text-sm text-negative"
        >
          {loadError}
        </p>
      )}

      {!loadError && rows.length === 0 ? (
        <p className="card muted">Nothing archived.</p>
      ) : (
        !loadError && (
          <section className="card">
            <ArchivedTable
              columns={[
                "Code",
                "Model",
                "Serial",
                "Location",
                "Purchase",
                "Deleted",
              ]}
              rows={rows.map((unit) => ({
                id: unit.id,
                label: unit.code,
                cells: [
                  {
                    content: unit.code,
                    className: "font-mono text-xs text-muted",
                  },
                  {
                    content:
                      [unit.models?.make, unit.models?.name]
                        .filter(Boolean)
                        .join(" ") || "—",
                    className: "font-medium text-ink",
                  },
                  {
                    content: unit.serial_number ?? "—",
                    className: "font-mono text-xs text-muted",
                  },
                  { content: unit.locations?.name ?? "—" },
                  { content: unit.purchases?.invoice_no ?? "—" },
                  {
                    content: formatWhen(unit.deleted_at) ?? "—",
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
