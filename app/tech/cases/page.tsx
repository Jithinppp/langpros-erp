import { createServerClient } from "@/lib/supabase/server";
import DetailEditModal from "@/components/entity-modal";

type CaseRow = { id: string; code: string; name: string };
type UnitRow = { id: string; code: string; case_id: string | null };

// Flight cases, read-only: a case's membership is what its QR stands for —
// the tech can see what a scan will move, but never change it.
export default async function TechCasesPage() {
  const supabase = await createServerClient();

  const [{ data: caseData }, { data: unitData }] = await Promise.all([
    supabase.from("unit_cases").select("id, code, name").order("code"),
    supabase
      .from("numbered_units")
      .select("id, code, case_id")
      .is("deleted_at", null)
      .order("code"),
  ]);
  const cases = (caseData ?? []) as CaseRow[];
  const units = (unitData ?? []) as UnitRow[];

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
            <div className="grid grid-cols-[1fr_1fr_5rem] items-center bg-page text-sm">
              <span className="px-4 py-2 font-medium">Case</span>
              <span className="px-4 py-2 font-medium">Units</span>
              <span className="px-4 py-2 text-right font-medium">Count</span>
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
                      <div className="grid grid-cols-[1fr_1fr] items-center transition-colors hover:bg-soft/70">
                        <div className="min-w-0 px-4 py-2.5">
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
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            Units inside ({codes.length})
                          </p>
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
                  <p className="px-4 py-2.5 text-right text-sm font-medium text-muted">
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
