import EmptyState from "@/components/empty-state";
import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import SearchBox from "@/components/search-box";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

type UnitRow = {
  id: string;
  code: string;
  models: { name: string | null; make: string | null } | null;
  unit_cases: { code: string; name: string } | null;
};

// Numbered units, read-only: recognize a fleet by its codes and cases.
export default async function TechUnitsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const supabase = await createServerClient();

  let query = supabase
    .from("numbered_units")
    .select("id, code, models(name, make), unit_cases(code, name)")
    .is("deleted_at", null)
    .order("code");

  const cleanQ = q?.trim() || "";
  if (cleanQ) {
    const { data: modelHits } = await supabase
      .from("models")
      .select("id")
      .ilike("name", `%${cleanQ}%`);
    const modelIds = (modelHits ?? []).map((model) => model.id);
    query = query.or(
      [
        `code.ilike.%${cleanQ}%`,
        ...(modelIds.length > 0 ? [`model_id.in.(${modelIds.join(",")})`] : []),
      ].join(","),
    );
  }

  const { data } = await fetchAllRows<UnitRow>((from, to) =>
    query.range(from, to),
  );
  const rows = data;

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Gear</p>
        <h1 className="page-title mt-1">Numbered units</h1>
        <p className="muted mt-1">
          {rows.length} {rows.length === 1 ? "unit" : "units"} · read-only
        </p>
      </div>

      <section className="card-flush">
        <div className="flex flex-wrap items-center justify-end gap-2 p-5 sm:p-6">
          <Link href="/tech/cases" className="btn-ghost">
            Flight cases
          </Link>
          <SearchBox
            action="/tech/units"
            placeholder="Search code or model"
            label="Search units"
            defaultValue={q ?? ""}
            className="w-full sm:w-64"
          />
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title="Nothing matches"
            hint="Try a different search or clear the filters."
          />
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full min-w-[560px] text-sm">
              <TableHeader>
                <TableRow>
                  <TableHead className="th">Code</TableHead>
                  <TableHead className="th">Model</TableHead>
                  <TableHead className="th">Case</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="row-divide">
                {rows.map((unit) => (
                  <TableRow key={unit.id} className="transition-colors hover:bg-row-hover">
                    <TableCell className="td font-mono text-xs text-ink">{unit.code}</TableCell>
                    <TableCell className="td text-muted">
                      {[unit.models?.make, unit.models?.name]
                        .filter(Boolean)
                        .join(" ") || "—"}
                    </TableCell>
                    <TableCell className="td text-muted">
                      {unit.unit_cases
                        ? `${unit.unit_cases.code} · ${unit.unit_cases.name}`
                        : "No case"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
