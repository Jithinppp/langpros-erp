import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { AddModal } from "@/components/entity-modal";
import CaseFields from "@/components/case-fields";
import ConfirmAction from "@/components/confirm-action";
import { deleteCase } from "./actions";
import type { UnitCase } from "@/lib/types";

const PLUS = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
    className="h-4 w-4"
  >
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const TRASH = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="h-4 w-4"
  >
    <path d="M3 6h18" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <path d="M10 11v6" />
    <path d="M14 11v6" />
  </svg>
);

export default async function CasesPage() {
  const supabase = await createServerClient();

  const [{ data }, { data: unitData }] = await Promise.all([
    supabase.from("unit_cases").select("*").order("code"),
    supabase.from("numbered_units").select("case_id").is("deleted_at", null),
  ]);
  const cases = (data ?? []) as UnitCase[];

  const countByCase = new Map<string, number>();
  for (const unit of (unitData ?? []) as { case_id: string | null }[]) {
    if (!unit.case_id) continue;
    countByCase.set(unit.case_id, (countByCase.get(unit.case_id) ?? 0) + 1);
  }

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

      <div>
        <AddModal
          title="Add flight case"
          trigger={<span className="btn-primary">{PLUS} Add case</span>}
        >
          <CaseFields />
        </AddModal>
      </div>

      {cases.length === 0 ? (
        <div className="card">
          <p className="muted">
            No cases yet. Add one, then fill it by model — its QR stands for
            everything inside.
          </p>
        </div>
      ) : (
        <section className="card overflow-x-auto p-0">
          <div className="min-w-[640px]">
            <div className="grid grid-cols-[1fr_5rem_3rem] items-center bg-page text-sm">
              <span className="px-4 py-2 font-medium">Case</span>
              <span className="px-4 py-2 text-right font-medium">Units</span>
              <span className="px-4 py-2 text-right font-medium"></span>
            </div>
            {cases.map((unitCase) => {
              const count = countByCase.get(unitCase.id) ?? 0;
              return (
                <div
                  key={unitCase.id}
                  className="grid grid-cols-[1fr_5rem_3rem] items-center border-t border-line"
                >
                  <Link
                    href={`/inv/cases/${unitCase.id}`}
                    className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-soft/70"
                  >
                    <span className="badge bg-page font-mono text-muted">
                      {unitCase.code}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        {unitCase.name}
                      </p>
                      {unitCase.notes && (
                        <p className="truncate text-xs text-muted">
                          {unitCase.notes}
                        </p>
                      )}
                    </div>
                  </Link>
                  <p className="px-4 py-2.5 text-right text-sm font-medium text-muted">
                    {count.toLocaleString()}
                  </p>
                  <div className="flex items-center justify-end px-4 py-2.5">
                    <ConfirmAction
                      action={deleteCase}
                      hidden={{ id: unitCase.id }}
                      trigger={TRASH}
                      triggerClassName="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                      triggerLabel={`Delete ${unitCase.name}`}
                      title={`Delete ${unitCase.name}?`}
                      description={`Removes the case (${unitCase.code}). The ${count} unit${count === 1 ? "" : "s"} inside are released back to the pool — gear is never deleted.`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}