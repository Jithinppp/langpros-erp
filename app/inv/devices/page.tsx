import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import StatusBadge from "@/components/status-badge";
import ConfirmAction from "@/components/confirm-action";
import { deleteDevices } from "./actions";
import type { AssetStatus } from "@/lib/types";
import { TrashIcon, PlusIcon, EyeIcon } from "@/components/icons";
import Pagination from "@/components/pagination";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type ModelOption = {
  id: string;
  name: string;
  make: string | null;
  categories: { name: string | null; code: string | null } | null;
};

type DeviceRow = {
  id: string;
  code: string;
  serial_number: string | null;
  status: AssetStatus;
  created_at: string;
  case_id: string | null;
  models: { name: string | null; make: string | null } | null;
  locations: { name: string | null } | null;
  unit_cases: { code: string | null; locations: { name: string | null } | null } | null;
};

const PAGE = 50;

const modelLabel = (model: Pick<ModelOption, "name" | "make">) =>
  [model.make, model.name].filter(Boolean).join(" ");

export default async function DevicesPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    model?: string;
    page?: string;
  }>;
}) {
  const { q, model, page } = await searchParams;
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const supabase = await createServerClient();

  const pageNumber = Math.max(1, Number(page) || 1);
  const from = (pageNumber - 1) * PAGE;
  const cleanQ = q?.trim().replace(/[,%()]/g, " ") || "";

  const { data: modelData } = await supabase
    .from("models")
    .select("id, name, make, categories(name, code)")
    .order("name");
  const options = (modelData ?? []) as unknown as ModelOption[];

  // Any model intent or search switches from the model dashboard to the unit list.
  const activeModel = model ? options.find((m) => m.id === model) ?? null : null;
  const listing = Boolean(activeModel || cleanQ);

  // One count per catalog model, taken from a single pass over the units.
  const counts = listing
    ? []
    : await fetchAllRows<{ model_id: string | null }>((from, to) =>
        supabase
          .from("numbered_units")
          .select("model_id")
          .is("deleted_at", null)
          .order("id")
          .range(from, to),
      ).then(({ data }) => {
        const perModel = new Map<string, number>();
        for (const unit of data) {
          if (!unit.model_id) continue;
          perModel.set(unit.model_id, (perModel.get(unit.model_id) ?? 0) + 1);
        }
        return options.map((option) => ({
          option,
          count: perModel.get(option.id) ?? 0,
        }));
      });
  const stocked = counts.filter((entry) => entry.count > 0);
  const grandTotal = stocked.reduce((sum, entry) => sum + entry.count, 0);

  let rows: DeviceRow[] = [];
  let total = 0;
  let queryError: string | null = null;

  if (listing) {
    let query = supabase
      .from("numbered_units")
      .select(
        "id, code, serial_number, status, created_at, case_id, models(name, make), locations(name), unit_cases(code, locations(name))",
        { count: "exact" },
      )
      .is("deleted_at", null);
    if (activeModel) query = query.eq("model_id", activeModel.id);
    if (cleanQ) {
      query = query.or(
        `code.ilike.%${cleanQ}%,serial_number.ilike.%${cleanQ}%`,
      );
    }

    const result = await query.order("code").range(from, from + PAGE - 1);
    rows = (result.data ?? []) as unknown as DeviceRow[];
    total = result.count ?? 0;
    queryError = result.error?.message ?? null;
  }

  const pages = Math.max(1, Math.ceil(total / PAGE));
  const pageHref = (target: number) =>
    areaLink(`/inv/devices?${new URLSearchParams({
      ...(activeModel ? { model: activeModel.id } : {}),
      ...(q ? { q } : {}),
      page: String(target),
    })}`);

  // Prefills the delete range with the model's real first and last codes.
  const bounds = activeModel
    ? await Promise.all([
        supabase
          .from("numbered_units")
          .select("code")
          .eq("model_id", activeModel.id)
          .is("deleted_at", null)
          .order("code")
          .limit(1),
        supabase
          .from("numbered_units")
          .select("code")
          .eq("model_id", activeModel.id)
          .is("deleted_at", null)
          .order("code", { ascending: false })
          .limit(1),
      ])
    : null;
  const firstCode = bounds?.[0].data?.[0]?.code ?? "";
  const lastCode = bounds?.[1].data?.[0]?.code ?? "";

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        {listing ? (
          <>
            <h1 className="page-title mt-1">
              {activeModel ? modelLabel(activeModel) : "Unit search"}
            </h1>
            <p className="muted mt-1">
              {total.toLocaleString()} {total === 1 ? "unit" : "units"}
              {cleanQ ? ` matching “${cleanQ}”` : ""}
              {activeModel?.categories?.name
                ? ` · ${activeModel.categories.name}`
                : ""}
            </p>
          </>
        ) : (
          <>
            <h1 className="page-title mt-1">Numbered units</h1>
            <p className="muted mt-1">
              {grandTotal.toLocaleString()} {grandTotal === 1 ? "unit" : "units"}{" "}
              across {stocked.length} {stocked.length === 1 ? "model" : "models"}
              {" · numbered receivers, tour guides and similar gear"}
            </p>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <form action={areaLink("/inv/devices")} className="flex items-center gap-2">
            {activeModel && (
              <input type="hidden" name="model" value={activeModel.id} />
            )}
            <Input
              name="q"
              defaultValue={q ?? ""}
              placeholder="Search code or serial"
              aria-label="Search numbered units"
              className="input w-64"
            />
            <Button variant="secondary" className="btn-ghost">Search</Button>
          </form>
          <Link href={areaLink("/inv/devices/archived")} className="btn-ghost">
            Archived
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {activeModel && (
            <ConfirmAction
              action={deleteDevices}
              hidden={{ model_id: activeModel.id }}
              triggerLabel="Delete units"
              trigger={
                <TrashIcon />
              }
              triggerClassName="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-negative-soft hover:text-negative"
              title={`Delete ${modelLabel(activeModel)} units?`}
              description="Permanently removes every unit whose code falls in this range. Their codes are never reused. This cannot be undone."
              confirmLabel="Delete units"
            >
              <div className="grid grid-cols-2 gap-3">
                <label>
                  <span className="label">From code</span>
                  <Input
                    name="from"
                    defaultValue={firstCode}
                    placeholder="e.g. REC-00001"
                    required
                    maxLength={26}
                    className="input font-mono"
                  />
                </label>
                <label>
                  <span className="label">To code</span>
                  <Input
                    name="to"
                    defaultValue={lastCode}
                    placeholder="e.g. REC-00100"
                    required
                    maxLength={26}
                    className="input font-mono"
                  />
                </label>
              </div>
            </ConfirmAction>
          )}
          <Link href={areaLink("/inv/cases")} className="btn-ghost">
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
              <rect x="4" y="7" width="16" height="13" rx="2" />
              <path d="M8 7V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V7" />
              <path d="M4 12h16" />
            </svg>
            Flight cases
          </Link>
          <Link href={areaLink("/inv/devices/export")} prefetch={false} className="btn-ghost">
            Export CSV
          </Link>
          <Link href={areaLink("/inv/devices/new")} className="btn-primary">
            <PlusIcon />
            Add units
          </Link>
        </div>
      </div>

      {queryError && (
        <p role="alert" className="rounded-lg border border-negative/15 bg-negative-soft px-4 py-3 text-sm text-negative">
          Could not load the units.
        </p>
      )}

      {listing ? (
        <>
          {rows.length === 0 ? (
            <div className="card">
              <p className="muted">
                {cleanQ
                  ? "No unit matches that code or serial."
                  : "No units for this model yet."}
              </p>
            </div>
          ) : (
            <div className="card">
              <Table className="w-full min-w-[720px] text-sm">
                <TableHeader>
                  <TableRow className="text-left">
                    <TableHead className="th">Code</TableHead>
                    <TableHead className="th">Model</TableHead>
                    <TableHead className="th">Serial</TableHead>
                    <TableHead className="th">Location</TableHead>
                    <TableHead className="th">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="row-divide">
                  {rows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="td">
                        <Link
                          href={areaLink(`/inv/devices/${row.id}`)}
                          className="font-mono text-[13px] font-medium text-brand hover:underline"
                        >
                          {row.code}
                        </Link>
                      </TableCell>
                      <TableCell className="td font-medium text-ink">
                        {[row.models?.make, row.models?.name]
                          .filter(Boolean)
                          .join(" ") || "—"}
                      </TableCell>
                      <TableCell className="td text-muted">
                        {row.serial_number ?? "—"}
                      </TableCell>
                      <TableCell className="td text-muted">
                        {row.unit_cases?.locations?.name ??
                          row.locations?.name ??
                          "—"}
                        {row.unit_cases?.code && (
                          <span className="ml-1 text-xs text-muted">
                            (via {row.unit_cases.code})
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="td">
                        <StatusBadge status={row.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <Pagination page={pageNumber} pages={pages} href={pageHref} />
        </>
      ) : stocked.length === 0 ? (
        <div className="card">
          <p className="muted">
            No units yet. Add a few under a catalog model, e.g. Receivers →
            LBB4502/08 (Bosch).
          </p>
        </div>
      ) : (
        <section className="card">
          <Table className="w-full min-w-[560px] text-sm">
            <TableHeader>
              <TableRow>
                <TableHead className="th">Model</TableHead>
                <TableHead className="th">Category</TableHead>
                <TableHead className="th text-right">Units</TableHead>
                <TableHead className="th">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="row-divide">
              {stocked.map(({ option, count }) => (
                <TableRow key={option.id}>
                  <TableCell className="td font-medium text-ink">
                    {modelLabel(option)}
                  </TableCell>
                  <TableCell className="td text-muted">
                    {option.categories?.name ?? "No category"}
                    {option.categories?.code
                      ? ` · ${option.categories.code}`
                      : ""}
                  </TableCell>
                  <TableCell className="td text-right">
                    {count.toLocaleString()}
                  </TableCell>
                  <TableCell className="td text-right">
                    <Link
                      href={areaLink(`/inv/devices?model=${option.id}`)}
                      aria-label={`Open units for ${modelLabel(option)}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-brand"
                    >
                      <EyeIcon />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}
    </div>
  );
}
