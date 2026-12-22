import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import StatusBadge from "@/components/status-badge";
import SelectMenu from "@/components/select-menu";
import ConfirmAction from "@/components/confirm-action";
import { updateCaseForm, setUnitCase, addUnitsToCase, deleteCase } from "../actions";
import type { AssetStatus } from "@/lib/types";
import { TrashIcon } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

type CaseRow = {
  id: string;
  code: string;
  name: string;
  notes: string | null;
  location_id: string | null;
};

type UnitRow = {
  id: string;
  code: string;
  status: AssetStatus;
  models: { name: string | null; make: string | null } | null;
};

export default async function CaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const supabase = await createServerClient();

  const { data: raw } = await supabase
    .from("unit_cases")
    .select("id, code, name, notes, location_id")
    .eq("id", id)
    .single();
  if (!raw) notFound();
  const unitCase = raw as unknown as CaseRow;

  // Only models that actually hold numbered units belong in a case —
  // serialized and bulk gear never rides in one. Count from one pass over
  // the units; a per-model count is a query per catalog row.
  const { data: allModels } = await supabase
    .from("models")
    .select("id, name, make")
    .eq("is_numbered", true)
    .order("name");
  const unitModels = await fetchAllRows<{ model_id: string | null }>(
    (from, to) =>
      supabase
        .from("numbered_units")
        .select("model_id")
        .is("deleted_at", null)
        .order("id")
        .range(from, to),
  );
  const stockPerModel = new Map<string, number>();
  for (const unit of unitModels.data) {
    if (!unit.model_id) continue;
    stockPerModel.set(
      unit.model_id,
      (stockPerModel.get(unit.model_id) ?? 0) + 1,
    );
  }
  const models = (
    (allModels ?? []) as { id: string; name: string; make: string | null }[]
  ).filter((model) => (stockPerModel.get(model.id) ?? 0) > 0);

  const { data: units } = await supabase
    .from("numbered_units")
    .select("id, code, status, models(name, make)")
    .eq("case_id", id)
    .is("deleted_at", null)
    .order("code");
  const members = (units ?? []) as unknown as UnitRow[];

  const { data: locationData } = await supabase
    .from("locations")
    .select("id, name")
    .order("name");
  const locations = (locationData ?? []) as { id: string; name: string }[];
  const locationName =
    locations.find((l) => l.id === unitCase.location_id)?.name ?? null;

  return (
    <div className="space-y-6">
      <div>
        <div>
          <h1 className="page-title">{unitCase.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="badge bg-page font-mono text-muted">
              {unitCase.code}
            </Badge>
            <Badge variant="secondary" className="badge bg-page text-muted">
              {members.length} {members.length === 1 ? "unit" : "units"}
            </Badge>
            {locationName && (
              <Badge variant="secondary" className="badge bg-page text-muted">{locationName}</Badge>
            )}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Link
            href={areaLink(`/inv/cases/${unitCase.id}/label?format=qr`)}
            target="_blank"
            className="btn-ghost"
          >
            QR label
          </Link>
          <Link
            href={areaLink(`/inv/cases/${unitCase.id}/label?format=barcode`)}
            target="_blank"
            className="btn-ghost"
          >
            Barcode label
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card">
          <p className="text-sm font-medium text-ink">Add by asset ID</p>
          <p className="mt-0.5 text-xs text-muted">
            Type a single unit code to move it into this case.
          </p>
          <form action={setUnitCase} className="mt-3 flex gap-2">
            <input type="hidden" name="case_id" value={unitCase.id} />
            <Input
              name="unit_code"
              placeholder="e.g. REC-00042"
              className="input font-mono"
            />
            <Button className="shrink-0">Add unit</Button>
          </form>
        </div>

        <div className="card">
          <p className="text-sm font-medium text-ink">Add by units &amp; quantity</p>
          <p className="mt-0.5 text-xs text-muted">
            Pull the next free units of a model into this case.
          </p>
          <form
            action={addUnitsToCase}
            className="mt-3 flex flex-wrap items-end gap-3"
          >
            <input type="hidden" name="case_id" value={unitCase.id} />
            <div className="flex-1 min-w-[12rem]">
              <span className="label">Model</span>
              <SelectMenu
                name="model_id"
                ariaLabel="Model"
                defaultValue=""
                options={[
                  { value: "", label: "— pick a model —" },
                  ...(models ?? []).map((model) => ({
                    value: model.id,
                    label: [model.make, model.name].filter(Boolean).join(" "),
                  })),
                ]}
              />
            </div>
            <label>
              <span className="label">Quantity</span>
              <Input
                name="quantity"
                type="number"
                min={1}
                max={5000}
                defaultValue={100}
                placeholder="e.g. 100"
                required
                className="input w-24"
              />
            </label>
            <Button className="shrink-0">Add units</Button>
          </form>
          <p className="mt-2 text-xs text-muted">
            Takes the next free units of that model: available, not deleted,
            not already in another case.
          </p>
        </div>
      </div>

      <section className="card">
        <h2 className="card-title mb-3">Edit case</h2>
        <form action={updateCaseForm} className="form-stack">
          <input type="hidden" name="id" value={unitCase.id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Name</span>
              <Input
                name="name"
                defaultValue={unitCase.name}
                placeholder="e.g. Rack 1"
                required
                maxLength={120}
                className="input w-full"
              />
            </label>
            <label className="block">
              <span className="label">Notes</span>
              <Input
                name="notes"
                defaultValue={unitCase.notes ?? ""}
                placeholder="Lock number, wheels, anything odd"
                maxLength={240}
                className="input w-full"
              />
            </label>
            <div className="block">
              <span className="label">Location</span>
              <SelectMenu
                name="location_id"
                ariaLabel="Location"
                defaultValue={unitCase.location_id ?? ""}
                options={[
                  { value: "", label: "— none —" },
                  ...locations.map((location) => ({
                    value: location.id,
                    label: location.name,
                  })),
                ]}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button>Save case</Button>
          </div>
        </form>
      </section>

      <section className="card">
        <h2 className="card-title mb-3">Units in this case</h2>

        {members.length === 0 ? (
          <p className="muted">No units assigned to this case yet.</p>
        ) : (
          <Table className="w-full min-w-[480px] text-sm">
            <TableHeader>
              <TableRow>
                <TableHead className="th">Code</TableHead>
                <TableHead className="th">Model</TableHead>
                <TableHead className="th">Status</TableHead>
                <TableHead className="th text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="row-divide">
              {members.map((unit) => (
                <TableRow key={unit.id} className="relative">
                  <TableCell className="td">
                    <Link
                      href={areaLink(`/inv/devices/${unit.id}`)}
                      aria-label={`Open ${unit.code}`}
                      className="row-link"
                    />
                    <span className="font-mono text-[13px] font-medium text-brand">
                      {unit.code}
                    </span>
                  </TableCell>
                  <TableCell className="td font-medium text-ink">
                    {[unit.models?.make, unit.models?.name]
                      .filter(Boolean)
                      .join(" ") || "—"}
                  </TableCell>
                  <TableCell className="td">
                    <StatusBadge status={unit.status} />
                  </TableCell>
                  <TableCell className="td text-right">
                    <form action={setUnitCase} className="relative z-10">
                      <input type="hidden" name="case_id" value="" />
                      <input type="hidden" name="unit_code" value={unit.code} />
                      <Button
                        variant="secondary"
                        size="sm"
                        
                        aria-label={`Remove ${unit.code} from case`}>
                        Remove
                      </Button>
                    </form>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      <div className="flex justify-center pt-2">
        <ConfirmAction
          action={deleteCase}
          hidden={{ id: unitCase.id }}
          triggerLabel="Delete case"
          trigger={
            <TrashIcon />
          }
          triggerClassName="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-negative-soft hover:text-negative"
          title={`Delete ${unitCase.name}?`}
          description={`Removes the case (${unitCase.code}). The ${members.length} unit${members.length === 1 ? "" : "s"} inside are released back to the pool — gear is never deleted.`}
          confirmLabel="Delete case"
        />
      </div>
    </div>
  );
}
