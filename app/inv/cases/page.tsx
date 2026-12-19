import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { AddModal } from "@/components/entity-modal";
import CaseFields from "@/components/case-fields";
import ConfirmAction from "@/components/confirm-action";
import { deleteCase } from "./actions";
import type { UnitCase } from "@/lib/types";
import { TrashIcon, PlusIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";

const TRASH = (
  <TrashIcon />
);

export default async function CasesPage() {
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const supabase = await createServerClient();

  const [{ data }, { data: unitData }, { data: locationData }] = await Promise.all([
    fetchAllRows<UnitCase>((from, to) =>
      supabase
        .from("unit_cases")
        .select("*")
        .order("code")
        .order("id")
        .range(from, to),
    ),
    fetchAllRows<{ case_id: string | null }>((from, to) =>
      supabase
        .from("numbered_units")
        .select("case_id")
        .is("deleted_at", null)
        .order("id")
        .range(from, to),
    ),
    fetchAllRows<{ id: string; name: string }>((from, to) =>
      supabase
        .from("locations")
        .select("id, name")
        .order("name")
        .order("id")
        .range(from, to),
    ),
  ]);
  const cases = data;
  const locations = locationData;

  const countByCase = new Map<string, number>();
  for (const unit of unitData) {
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
          trigger={<span className="btn-primary"><PlusIcon /> Add case</span>}
        >
          <CaseFields locations={locations} />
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
            <div className="grid grid-cols-[1fr_5rem_3rem] items-center text-sm">
              <span className="px-4 py-2 font-medium text-muted">Case</span>
              <span className="px-4 py-2 text-right font-medium text-muted">Units</span>
              <span className="px-4 py-2 text-right font-medium text-muted"></span>
            </div>
            {cases.map((unitCase) => {
              const count = countByCase.get(unitCase.id) ?? 0;
              return (
                <div
                  key={unitCase.id}
                  className="grid grid-cols-[1fr_5rem_3rem] items-center border-t border-line"
                >
                  <Link
                    href={areaLink(`/inv/cases/${unitCase.id}`)}
                    className="flex items-center gap-3 px-4 py-2 transition-colors hover:bg-row-hover"
                  >
                    <Badge variant="secondary" className="badge bg-page font-mono text-muted">
                      {unitCase.code}
                    </Badge>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        {unitCase.name}
                      </p>
                      {unitCase.notes && (
                        <p className="truncate text-xs text-muted">
                          {unitCase.notes}
                        </p>
                      )}
                      {unitCase.location_id && (
                        <p className="truncate text-xs text-muted">
                          {locations.find((l) => l.id === unitCase.location_id)?.name}
                        </p>
                      )}
                    </div>
                  </Link>
                  <p className="px-4 py-2 text-right text-sm font-medium text-muted">
                    {count.toLocaleString()}
                  </p>
                  <div className="flex items-center justify-end px-4 py-2">
                    <ConfirmAction
                      action={deleteCase}
                      hidden={{ id: unitCase.id }}
                      trigger={TRASH}
                      triggerClassName="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-negative-soft hover:text-negative"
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