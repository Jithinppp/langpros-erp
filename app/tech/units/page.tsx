import EmptyState from "@/components/empty-state";
import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import SearchBox from "@/components/search-box";
import Pagination from "@/components/pagination";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

type UnitRow = {
  id: string;
  code: string;
  models: { name: string | null; make: string | null } | null;
  unit_cases: { code: string; name: string } | null;
};

// Numbered units, read-only: recognize a fleet by its codes and cases.
const PAGE = 100;

export default async function TechUnitsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { q, page } = await searchParams;
  const pageNumber = Math.max(1, Math.floor(Number(page)) || 1);
  const supabase = await createServerClient();

  let query = supabase
    .from("numbered_units")
    .select("id, code, models(name, make), unit_cases(code, name)", {
      count: "exact",
    })
    .is("deleted_at", null)
    .order("code")
    .order("id");

  const cleanQ = q?.trim() || "";
  if (cleanQ) {
    const { data: modelHits } = await supabase
      .from("models")
      .select("id")
      .is("deleted_at", null)
      .ilike("name", `%${cleanQ}%`);
    const modelIds = (modelHits ?? []).map((model) => model.id);
    query = query.or(
      [
        `code.ilike.%${cleanQ}%`,
        ...(modelIds.length > 0 ? [`model_id.in.(${modelIds.join(",")})`] : []),
      ].join(","),
    );
  }

  const from = (pageNumber - 1) * PAGE;
  const { data, count } = await query.range(from, from + PAGE - 1);
  const rows = (data ?? []) as unknown as UnitRow[];
  const total = count ?? rows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (target > 1) params.set("page", String(target));
    const query = params.toString();
    return `/tech/units${query ? `?${query}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title mt-1">Numbered units</h1>
        <p className="muted mt-1">
          {total.toLocaleString()} {total === 1 ? "unit" : "units"} · read-only
        </p>
      </div>

      <section className="card">
        <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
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
          <div>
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
            <Pagination
              page={pageNumber}
              pages={pages}
              href={pageHref}
              className="mt-4 flex items-center justify-between gap-3"
            />
          </div>
        )}
      </section>
    </div>
  );
}
