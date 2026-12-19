import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import DetailEditModal from "@/components/entity-modal";

type CaseRow = { id: string; code: string; name: string };
type UnitRow = { id: string; code: string; case_id: string | null };

// Flight cases, read-only: a case's membership is what its QR stands for —
// the tech can see what a scan will move, but never change it.
export default async function TechCasesPage() {
  const supabase = await createServerClient();

  const [{ data: cases }, { data: units }] = await Promise.all([
    fetchAllRows<CaseRow>((from, to) =>
      supabase
        .from("unit_cases")
        .select("id, code, name")
        .order("code")
        .order("id")
        .range(from, to),
    ),
    fetchAllRows<UnitRow>((from, to) =>
      supabase
        .from("numbered_units")
        .select("id, code, case_id")
        .is("deleted_at", null)
        .order("code")
        .order("id")
        .range(from, to),
    ),
  ]);

  const byCase = new Map<string, string[]>();
  for (const unit of units) {
    if (!unit.case_id) continue;
    const list = byCase.get(unit.case_id) ?? [];
    list.push(unit.code);
    byCase.set(unit.case_id, list);
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Gear</p>
        <h1 className="page-title mt-1">Flight cases</h1>
        <p className="muted mt-1">
          {cases.length} {cases.length === 1 ? "case" : "cases"} · a case QR
          checks its whole contents in and out · read-only
        </p>
      </div>

      {cases.length === 0 ? (
        <div className="card">
          <p className="muted">No cases yet.</p>
        </div>
      ) : (
        <section className="card overflow-x-auto p-0">
          <div className="min-w-[560px]">
            <div className="grid grid-cols-[1fr_1fr_5rem] items-center text-sm">
              <span className="px-4 py-2 font-medium text-muted">Case</span>
              <span className="px-4 py-2 font-medium text-muted">Units</span>
              <span className="px-4 py-2 text-right font-medium text-muted">Count</span>
            </div>
            {cases.map((unitCase) => {
              const codes = byCase.get(unitCase.id) ?? [];
              return (
                <div
                  key={unitCase.id}
                  className="grid grid-cols-[1fr_1fr_5rem] items-center border-t border-line"
                >
                  <DetailEditModal
                    wrapperClassName="contents"
                    triggerClassName="col-span-2"
                    title={unitCase.code}
                    trigger={
                      <div className="grid grid-cols-[1fr_1fr] items-center transition-colors hover:bg-row-hover">
                        <div className="min-w-0 px-4 py-2">
                          <p className="font-mono text-[13px] font-medium text-ink">
                            {unitCase.code}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-muted">
                            {unitCase.name}
                          </p>
                        </div>
                        <p className="min-w-0 truncate px-4 text-xs text-muted">
                          {codes.length === 0
                            ? "—"
                            : codes.slice(0, 4).join(", ") +
                              (codes.length > 4 ? ` +${codes.length - 4}` : "")}
                        </p>
                      </div>
                    }
                    detail={
                      <div className="space-y-4">
                        <div>
                          <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.27 6.96L12 12.01l8.73-5.05M12 22.08V12" /></svg>
                            Units inside ({codes.length})
                          </div>
                          {codes.length === 0 ? (
                            <p className="muted mt-1 text-sm">
                              Empty case.
                            </p>
                          ) : (
                            <ul className="mt-1 space-y-1">
                              {codes.map((code) => (
                                <li key={code} className="font-mono text-sm text-ink">
                                  {code}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    }
                  />
                  <p className="px-4 py-2 text-right text-sm font-medium text-muted">
                    {codes.length}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
