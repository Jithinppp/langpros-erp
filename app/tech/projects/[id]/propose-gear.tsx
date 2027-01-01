import { Suspense } from "react";
import { createServerClient } from "@/lib/supabase/server";
import AddGearBrowser from "@/app/pm/projects/[id]/add-gear-browser";
import GearFilters from "@/components/gear-filters";
import { loadCaseUnits } from "@/lib/queries/project-cases";
import type { LineRow } from "@/app/pm/projects/[id]/gear";
import type { ProjectStatus } from "@/lib/types";

type CategoryRow = {
  id: string;
  name: string;
  parent_id: string | null;
};

export default async function ProposeGearBrowser({
  project,
  cat,
  lineq,
  page,
  kpage,
  bpage,
  npage,
}: {
  project: {
    id: string;
    job_id: string;
    event_name: string | null;
    status: ProjectStatus;
    load_in_date: string | null;
    load_out_date: string | null;
    event_start_date: string | null;
    event_end_date: string | null;
  };
  cat?: string;
  lineq?: string;
  page?: string;
  kpage?: string;
  bpage?: string;
  npage?: string;
}) {
  const supabase = await createServerClient();
  const [{ data: items }, { data: categories }] = await Promise.all([
    supabase
      .from("project_items")
      .select(
        "id, quantity, subrent, notes, asset_id, model_id, case_id, kit_id, supplier_id, suppliers(name), assets(asset_tag, name, kind, model_id, quantity, status, models(name, make)), models(name, make), unit_cases(id, code, name), kits(id, code, name)",
      )
      .eq("project_id", project.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("categories")
      .select("id, name, parent_id")
      .is("deleted_at", null)
      .order("name"),
  ]);
  const lines = (items ?? []) as unknown as LineRow[];
  const cats = (categories ?? []) as CategoryRow[];
  const catById = new Map(cats.map((row) => [row.id, row]));
  const catLabel = (id: string) => {
    const row = catById.get(id);
    if (!row) return "—";
    const parent = row.parent_id ? catById.get(row.parent_id) : null;
    return parent ? `${parent.name} · ${row.name}` : row.name;
  };
  const ownCaseIds = [
    ...new Set(
      lines
        .map((line) => line.case_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const ownCaseUnits = ownCaseIds.length
    ? await loadCaseUnits(supabase, ownCaseIds)
    : [];

  return (
    <>
      <GearFilters
        projectId={project.id}
        categories={cats.map((category) => ({
          id: category.id,
          label: catLabel(category.id),
        }))}
        cat={cat}
        lineq={lineq}
        basePath={`/tech/projects/${project.id}`}
        tab="propose"
      />
      <Suspense
        fallback={
          <div className="mt-4 rounded-[var(--radius-popover)] bg-soft/50 p-4 sm:p-5">
            <p className="muted text-sm">Loading gear browser…</p>
          </div>
        }
      >
        <AddGearBrowser
          project={project}
          area="tech"
          isPM={false}
          mode="propose"
          cat={cat}
          lineq={lineq}
          lines={lines}
          categories={cats}
          ownCaseUnits={ownCaseUnits}
          page={page}
          kpage={kpage}
          bpage={bpage}
          npage={npage}
        />
      </Suspense>
    </>
  );
}
