import { createServerClient } from "@/lib/supabase/server";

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

  const { data } = await query;
  const rows = (data as unknown as UnitRow[]) ?? [];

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
        <div className="flex justify-end p-5 sm:p-6">
          <form action="/tech/units" className="relative w-full sm:w-64">
            <input
              name="q"
              defaultValue={q ?? ""}
              placeholder="Search code or model"
              aria-label="Search units"
              className="w-full rounded-xl border border-line bg-white py-2 pr-3 pl-9 text-sm text-ink placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/15 focus:outline-none"
            />
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
            >
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
          </form>
        </div>

        {rows.length === 0 ? (
          <p className="muted px-6 pb-6">Nothing matches.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr>
                  <th className="th">Code</th>
                  <th className="th">Model</th>
                  <th className="th">Case</th>
                </tr>
              </thead>
              <tbody className="row-divide">
                {rows.map((unit) => (
                  <tr key={unit.id} className="transition-colors hover:bg-soft/70">
                    <td className="td font-mono text-xs text-ink">{unit.code}</td>
                    <td className="td text-muted">
                      {[unit.models?.make, unit.models?.name]
                        .filter(Boolean)
                        .join(" ") || "—"}
                    </td>
                    <td className="td text-muted">
                      {unit.unit_cases
                        ? `${unit.unit_cases.code} · ${unit.unit_cases.name}`
                        : "No case"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
