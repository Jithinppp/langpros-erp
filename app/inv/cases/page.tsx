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
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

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

      <div className="flex justify-end">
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
        <section className="card">
          <Table className="w-full min-w-[640px] text-sm">
            <TableHeader>
              <TableRow>
                <TableHead className="th">Case</TableHead>
                <TableHead className="th">Location</TableHead>
                <TableHead className="th">Units</TableHead>
                <TableHead className="th">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="row-divide">
              {cases.map((unitCase) => {
                const count = countByCase.get(unitCase.id) ?? 0;
                const locationName =
                  locations.find((l) => l.id === unitCase.location_id)?.name ??
                  null;
                return (
                  <TableRow key={unitCase.id}>
                    <TableCell className="td">
                      <Link
                        href={areaLink(`/inv/cases/${unitCase.id}`)}
                        className="inline-flex items-center gap-2 font-medium text-ink"
                      >
                        <Badge variant="secondary" className="badge bg-page font-mono text-muted">
                          {unitCase.code}
                        </Badge>
                        {unitCase.name}
                      </Link>
                      {unitCase.notes && (
                        <span className="mt-0.5 block text-xs text-muted">
                          {unitCase.notes}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="td text-muted">
                      {locationName ?? "—"}
                    </TableCell>
                    <TableCell className="td">
                      {count.toLocaleString()}
                    </TableCell>
                    <TableCell className="td text-right">
                      <ConfirmAction
                        action={deleteCase}
                        hidden={{ id: unitCase.id }}
                        trigger={TRASH}
                        triggerClassName="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-negative-soft hover:text-negative"
                        triggerLabel={`Delete ${unitCase.name}`}
                        title={`Delete ${unitCase.name}?`}
                        description={`Removes the case (${unitCase.code}). The ${count} unit${count === 1 ? "" : "s"} inside are released back to the pool — gear is never deleted.`}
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