import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { formatWhen } from "@/lib/when";
import ArchivedTable from "@/components/archived-table";

type ArchivedCategory = { id: string; name: string; deleted_at: string | null };
type ArchivedModel = {
  id: string;
  name: string;
  deleted_at: string | null;
  categories: { name: string | null } | null;
};

export default async function ArchivedCatalogPage() {
  const supabase = await createServerClient();
  const [categoriesRes, modelsRes] = await Promise.all([
    fetchAllRows<ArchivedCategory>((from, to) =>
      supabase
        .from("categories")
        .select("id, name, deleted_at")
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    fetchAllRows<ArchivedModel>((from, to) =>
      supabase
        .from("models")
        .select("id, name, deleted_at, categories(name)")
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
  ]);
  const loadError = categoriesRes.error || modelsRes.error ? "Could not load the archived catalog." : null;
  const rows = [
    ...categoriesRes.data.map((row) => ({
      id: `cat:${row.id}`,
      label: row.name,
      cells: [
        { content: "Category", className: "text-muted" },
        { content: row.name, className: "font-medium text-ink" },
        { content: "—" },
        { content: formatWhen(row.deleted_at) ?? "—", className: "whitespace-nowrap text-muted" },
      ],
    })),
    ...modelsRes.data.map((row) => ({
      id: `model:${row.id}`,
      label: row.name,
      cells: [
        { content: "Model", className: "text-muted" },
        { content: row.name, className: "font-medium text-ink" },
        { content: row.categories?.name ?? "—" },
        { content: formatWhen(row.deleted_at) ?? "—", className: "whitespace-nowrap text-muted" },
      ],
    })),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title mt-1">Archived catalog</h1>
        <p className="muted mt-1">
          {rows.length} archived {rows.length === 1 ? "record" : "records"} · kept for history.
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
              columns={["Type", "Name", "Category", "Archived"]}
              rows={rows}
            />
          </section>
        )
      )}
    </div>
  );
}
