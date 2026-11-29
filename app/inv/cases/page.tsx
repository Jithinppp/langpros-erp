import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import DetailEditModal, { AddModal } from "@/components/entity-modal";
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="section-label">Inventory</p>
          <h1 className="page-title mt-1">Flight cases</h1>
          <p className="muted mt-1">
            {cases.length} {cases.length === 1 ? "case" : "cases"} · a case QR
            checks its whole contents in and out
          </p>
        </div>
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
          <div className="min-w-[720px]">
            <div className="grid grid-cols-[1fr_5rem_13rem] items-center bg-page text-sm">
              <span className="px-4 py-2 font-medium">Case</span>
              <span className="px-4 py-2 text-right font-medium">Units</span>
              <span className="px-4 py-2 text-right font-medium">Actions</span>
            </div>
            {cases.map((unitCase) => {
              const count = countByCase.get(unitCase.id) ?? 0;
              return (
                <div
                  key={unitCase.id}
                  className="grid grid-cols-[1fr_5rem_13rem] items-center border-t border-line"
                >
                  <DetailEditModal
                    wrapperClassName="contents"
                    triggerClassName="col-span-1"
                    title={unitCase.name}
                    trigger={
                      <div className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-soft/70">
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
                      </div>
                    }
                    detail={
                      <div className="space-y-4">
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            Case code
                          </p>
                          <p className="mt-1 font-mono text-sm text-ink">
                            {unitCase.code}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            Contents
                          </p>
                          <p className="mt-1 text-sm text-ink">
                            {count.toLocaleString()}{" "}
                            {count === 1 ? "unit" : "units"} inside
                          </p>
                        </div>
                        {unitCase.notes && (
                          <div>
                            <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                              Notes
                            </p>
                            <p className="mt-1 text-sm italic text-muted">
                              {unitCase.notes}
                            </p>
                          </div>
                        )}
                        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/inv/cases/${unitCase.id}/label?format=qr`}
                              target="_blank"
                              className="btn-ghost"
                            >
                              QR label
                            </Link>
                            <Link
                              href={`/inv/cases/${unitCase.id}/label?format=barcode`}
                              target="_blank"
                              className="btn-ghost"
                            >
                              Barcode label
                            </Link>
                          </div>
                          <Link
                            href={`/inv/cases/${unitCase.id}`}
                            className="btn-primary"
                          >
                            Manage units
                          </Link>
                        </div>
                      </div>
                    }
                    actions={
                      <ConfirmAction
                        action={deleteCase}
                        hidden={{ id: unitCase.id }}
                        trigger={TRASH}
                        triggerClassName="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                        triggerLabel={`Delete ${unitCase.name}`}
                        title={`Delete ${unitCase.name}?`}
                        description={`Removes the case (${unitCase.code}). The ${count} unit${count === 1 ? "" : "s"} inside are released back to the pool — gear is never deleted.`}
                      />
                    }
                  />
                  <p className="px-4 py-2.5 text-right text-sm font-medium text-muted">
                    {count.toLocaleString()}
                  </p>
                  <div className="flex items-center justify-end gap-2 px-4 py-2.5">
                    <Link
                      href={`/inv/cases/${unitCase.id}/label?format=qr`}
                      target="_blank"
                      className="btn-small"
                    >
                      QR
                    </Link>
                    <Link
                      href={`/inv/cases/${unitCase.id}`}
                      className="btn-small"
                    >
                      Manage
                    </Link>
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