import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import DetailEditModal, { AddModal } from "@/components/entity-modal";
import CaseFields from "@/components/case-fields";
import type { UnitCase } from "@/lib/types";

type CaseRow = UnitCase;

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

export default async function CasesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createServerClient();

  const [{ data }, { data: unitData }] = await Promise.all([
    supabase.from("unit_cases").select("*").order("code"),
    supabase.from("numbered_units").select("case_id").is("deleted_at", null),
  ]);
  const cases = (data ?? []) as CaseRow[];

  // One pass over the units, counted in memory — a count query per case
  // would be one round-trip per row on every page view.
  const countByCase = new Map<string, number>();
  for (const unit of (unitData ?? []) as { case_id: string | null }[]) {
    if (!unit.case_id) continue;
    countByCase.set(unit.case_id, (countByCase.get(unit.case_id) ?? 0) + 1);
  }
  const counts = cases.map((unitCase) => ({
    unitCase,
    count: countByCase.get(unitCase.id) ?? 0,
  }));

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

      <div className="flex justify-end">
        <AddModal
          title="Add flight case"
          trigger={
            <span className="btn-primary">
              {PLUS} Add case
            </span>
          }
        >
          <CaseFields />
        </AddModal>
      </div>

      {counts.length === 0 ? (
        <div className="card">
          <p className="muted">
            No cases yet. Add one, then fill it by model — its QR stands for
            everything inside.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {counts.map(({ unitCase, count }) => (
            <DetailEditModal
              key={unitCase.id}
              title={unitCase.name}
              trigger={
                <div className="card h-full transition-colors hover:border-brand">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        {unitCase.name}
                      </p>
                      {unitCase.notes && (
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {unitCase.notes}
                        </p>
                      )}
                    </div>
                    <span className="badge bg-page font-mono text-muted">
                      {unitCase.code}
                    </span>
                  </div>
                  <p className="mt-4 text-2xl font-semibold tracking-[-0.02em] text-ink">
                    {count.toLocaleString()}
                    <span className="ml-1.5 text-[13px] font-normal text-muted">
                      {count === 1 ? "unit" : "units"}
                    </span>
                  </p>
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
            />
          ))}
        </div>
      )}
    </div>
  );
}
