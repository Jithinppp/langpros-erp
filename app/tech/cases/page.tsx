import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import DetailEditModal from "@/components/entity-modal";
import { EyeIcon } from "@/components/icons";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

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
        <section className="card">
          <Table className="w-full min-w-[560px] text-sm">
            <TableHeader>
              <TableRow>
                <TableHead className="th">Case</TableHead>
                <TableHead className="th">Units</TableHead>
                <TableHead className="th">Count</TableHead>
                <TableHead className="th">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="row-divide">
              {cases.map((unitCase) => {
                const codes = byCase.get(unitCase.id) ?? [];
                return (
                  <TableRow key={unitCase.id}>
                    <TableCell className="td">
                      <p className="font-mono text-[13px] font-medium text-ink">
                        {unitCase.code}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {unitCase.name}
                      </p>
                    </TableCell>
                    <TableCell className="td text-muted">
                      {codes.length === 0
                        ? "—"
                        : codes.slice(0, 4).join(", ") +
                          (codes.length > 4 ? ` +${codes.length - 4}` : "")}
                    </TableCell>
                    <TableCell className="td">
                      {codes.length}
                    </TableCell>
                    <TableCell className="td text-right">
                      <DetailEditModal
                        title={unitCase.code}
                        trigger={
                          <>
                            <EyeIcon />
                            <span className="sr-only">View {unitCase.name}</span>
                          </>
                        }
                        triggerClassName="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-brand"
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
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </section>
      )}
    </div>
  );
}
