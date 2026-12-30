import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { formatWhen } from "@/lib/when";
import ArchivedTable from "@/components/archived-table";

type Row = { id: string; name: string; deleted_at: string | null };

export default async function ArchivedLocationsPage() {
  const supabase = await createServerClient();
  const { data: rows, error } = await fetchAllRows<Row>((from, to) =>
    supabase
      .from("locations")
      .select("id, name, deleted_at")
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false })
      .order("id")
      .range(from, to),
  );

  const loadError = error ? "{loadError}" : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title mt-1">Archived locations</h1>
        <p className="muted mt-1">
          {rows.length} archived {rows.length === 1 ? "location" : "locations"} · kept for history.
        </p>
      </div>
      {loadError && (
        <p role="alert" className="rounded-lg border border-negative/15 bg-negative-soft px-4 py-3 text-sm text-negative">
          {loadError}
        </p>
      )}
      {!loadError && rows.length === 0 ? (
        <p className="card muted">Nothing archived.</p>
      ) : (
        !loadError && (
          <section className="card">
            <ArchivedTable
              columns={["Location", "Archived"]}
              rows={rows.map((row) => ({
                id: row.id,
                label: row.name,
                cells: [
                  { content: row.name, className: "font-medium text-ink" },
                  { content: formatWhen(row.deleted_at) ?? "—", className: "whitespace-nowrap text-muted" },
                ],
              }))}
            />
          </section>
        )
      )}
    </div>
  );
}
