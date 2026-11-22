import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { createCase } from "./actions";

type CaseRow = {
  id: string;
  code: string;
  name: string;
  notes: string | null;
};

export default async function CasesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createServerClient();

  const { data } = await supabase
    .from("unit_cases")
    .select("id, code, name, notes")
    .order("code");
  const cases = (data ?? []) as CaseRow[];

  const counts = await Promise.all(
    cases.map(async (unitCase) => {
      const { count } = await supabase
        .from("numbered_units")
        .select("id", { head: true, count: "exact" })
        .eq("case_id", unitCase.id)
        .is("deleted_at", null);
      return { unitCase, count: count ?? 0 };
    }),
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Flight cases</h1>
        <p className="muted mt-1">
          {cases.length} {cases.length === 1 ? "case" : "cases"} · a case QR
          checks its whole contents in and out
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {counts.length === 0 ? (
        <div className="card">
          <p className="muted">
            No cases yet. Create one, then add units by their codes — its QR
          stands for everything inside.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {counts.map(({ unitCase, count }) => (
            <Link
              key={unitCase.id}
              href={`/inv/cases/${unitCase.id}`}
              className="card group transition-colors hover:border-brand"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {unitCase.name}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {unitCase.notes ?? ""}
                  </p>
                </div>
                <span className="badge bg-page font-mono text-muted group-hover:text-brand">
                  {unitCase.code}
                </span>
              </div>
              <p className="mt-4 text-2xl font-semibold tracking-[-0.02em] text-ink">
                {count.toLocaleString()}
                <span className="ml-1.5 text-[13px] font-normal text-muted">
                  {count === 1 ? "unit" : "units"}
                </span>
              </p>
            </Link>
          ))}
        </div>
      )}

      <section className="card">
        <h2 className="card-title mb-3">New case</h2>
        <form action={createCase} className="form-stack max-w-xl">
          <div className="form-grid">
            <label>
              <span className="label">Name</span>
              <input name="name" required maxLength={120} className="input" />
            </label>
            <label>
              <span className="label">Notes</span>
              <input name="notes" maxLength={240} className="input" />
            </label>
          </div>
          <p className="muted text-[12.5px]">
            The case code (FLC-00001) is assigned automatically.
          </p>
          <div className="form-actions">
            <button className="btn-primary">Create case</button>
          </div>
        </form>
      </section>
    </div>
  );
}
