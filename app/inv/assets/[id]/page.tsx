import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/locale";
import { areaHref, purchasesHref } from "@/lib/area";
import { purchaseLine } from "@/lib/purchases";
import { areaBase } from "@/lib/area.server";
import { companyDay, formatDate, formatWhen } from "@/lib/when";
import StatusBadge from "@/components/status-badge";
import ConfirmAction from "@/components/confirm-action";
import AssetImages from "./images";
import AssetLabel from "@/components/asset-label";
import SelectMenu from "@/components/select-menu";

import AssetEditor from "@/components/asset-editor";
import DateField from "@/components/date-field";
import DetailGrid from "@/components/detail-grid";
import { deleteAsset } from "../actions";
import {
  deleteAssetDocument,
  reportDamage,
  uploadAssetDocument,
  writeOffAsset,
} from "./actions";
import { updateSchedule } from "@/app/inv/maintenance/actions";
import { categoryOptions } from "@/lib/categories";
import { orgName } from "@/lib/org";
import type { Asset, Frequency, MaintType } from "@/lib/types";
import type { ReactNode } from "react";
import { TrashIcon } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type KitItem = Pick<Asset, "id" | "asset_tag" | "name" | "kind"> & {
  models: { name: string | null } | null;
};

const MAINT_TYPES: MaintType[] = [
  "repair",
  "service",
  "inspection",
  "safety_test",
];
const FREQUENCIES: Frequency[] = [
  "daily",
  "weekly",
  "monthly",
  "quarterly",
  "yearly",
];

export default async function AssetDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    edit?: string;
    maint?: string;
  }>;
}) {
  const { id } = await params;
  const { maint } = await searchParams;
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const supabase = await createServerClient();

  const [
    asset,
    categories,
    locations,
    suppliers,
    purchases,
    images,
    schedules,
    records,
    documents,
    damage,
    movements,
  ] = await Promise.all([
      supabase
        .from("assets")
        .select(
          "*, models(id, name), locations(id, name), purchases(id, invoice_no, purchase_date, suppliers(name))",
        )
        .eq("id", id)
        .single(),
      supabase.from("categories").select("*").order("sort_order").order("name"),
      supabase.from("locations").select("id, name").order("name"),
      supabase
        .from("suppliers")
        .select("id, name")
        .is("deleted_at", null)
        .order("name"),
      supabase
        .from("purchases")
        .select("id, invoice_no, purchase_date, suppliers(name)")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("asset_images")
        .select("*")
        .eq("asset_id", id)
        .order("created_at"),
      supabase
        .from("maintenance_schedules")
        .select("*")
        .eq("asset_id", id)
        .order("next_due_date"),
      supabase
        .from("maintenance_records")
        .select("*")
        .eq("asset_id", id)
        .order("date", { ascending: false })
        .limit(25),
      supabase
        .from("asset_documents")
        .select("*")
        .eq("asset_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("damage_reports")
        .select("*")
        .eq("asset_id", id)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("stock_movements")
        .select("*")
        .eq("asset_id", id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

  if (!asset.data) notFound();
  const a = asset.data;
  const purchaseOptions = ((purchases.data ?? []) as unknown as {
    id: string;
    invoice_no: string | null;
    purchase_date: string | null;
    suppliers: { name: string | null } | null;
  }[]).map((purchase) => ({
    id: purchase.id,
    label: purchaseLine({
      invoice_no: purchase.invoice_no,
      supplier_name: purchase.suppliers?.name ?? null,
      purchase_date: purchase.purchase_date,
    }),
  }));
  const currentPurchase = a.purchases;
  if (
    currentPurchase &&
    !purchaseOptions.some((o) => o.id === currentPurchase.id)
  ) {
    purchaseOptions.unshift({
      id: currentPurchase.id,
      label: purchaseLine({
        invoice_no: currentPurchase.invoice_no,
        supplier_name: currentPurchase.suppliers?.name ?? null,
        purchase_date: currentPurchase.purchase_date,
      }),
    });
  }

  let parentKit: {
    id: string;
    asset_tag: string | null;
    name: string | null;
  } | null = null;
  if (a.parent_kit_id) {
    const { data } = await supabase
      .from("assets")
      .select("id, asset_tag, name")
      .eq("id", a.parent_kit_id)
      .single();
    parentKit = data;
  }

  // How many live projects still plan this asset; the delete removes those
  // lines, so say so before the click.
  const { count: plannedOn } = await supabase
    .from("project_items")
    .select("id", { head: true, count: "exact" })
    .eq("asset_id", id);

  const kitItems: KitItem[] =
    a.kind === "kit"
      ? (((await supabase
          .from("assets")
          .select("id, asset_tag, name, kind, models(name)")
          .eq("parent_kit_id", id)
          .order("asset_tag")).data ?? []) as KitItem[])
      : [];

  const model = a.model_id
    ? (
        await supabase
          .from("models")
          .select("name, category_id, day_rate, week_rate")
          .eq("id", a.model_id)
          .single()
      ).data
    : null;
  const modelName = model?.name ?? null;
  const locationName =
    locations.data?.find((l) => l.id === a.location_id)?.name ?? null;

  // What this unit (or, for bulk, its model) is already promised to, so a
  // booking can be seen here instead of only on the project page.
  const today = companyDay();
  const bookingQuery = supabase
    .from("project_items")
    .select(
      "id, quantity, notes, projects!inner(id, job_id, event_name, load_in_date, load_out_date, status, deleted_at, clients(name))",
    )
    .in("projects.status", ["draft", "confirmed", "prep", "on_site"])
    .is("projects.deleted_at", null)
    .gte("projects.load_out_date", today)
    .order("projects(load_in_date)");
  const { data: bookings } = await (a.model_id
    ? bookingQuery.or(
        `asset_id.eq.${a.id},and(model_id.eq.${a.model_id},asset_id.is.null)`,
      )
    : bookingQuery.eq("asset_id", a.id));

  const I = (d: string) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d={d} /></svg>
  );
  const rows: { label: string; value: ReactNode; icon?: ReactNode }[] = [
    { label: "Model", value: modelName, icon: I("M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z") },
    a.kind === "bulk"
      ? {
          label: "Stock",
          value: `${a.quantity} on hand (min ${a.min_stock})`,
          icon: I("M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"),
        }
      : { label: "Serial number", value: a.serial_number, icon: I("M7 20l4-16M17 20l-4-16M2 12h20") },
    { label: "Barcode", value: a.barcode, icon: I("M3 5v14M7 5v14M11 5v14M15 5v14M19 5v14") },
    { label: "Supplier serial", value: a.supplier_serial, icon: I("M7 20l4-16M17 20l-4-16M2 12h20") },
    {
      label: "Hire rate",
      value:
        model?.day_rate != null || model?.week_rate != null
          ? [
              model?.day_rate != null
                ? `${formatMoney(model.day_rate)}/day`
                : null,
              model?.week_rate != null
                ? `${formatMoney(model.week_rate)}/week`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")
          : null,
      icon: I("M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"),
    },
    { label: "Condition", value: a.condition, icon: I("M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z") },
    { label: "Ownership", value: a.ownership, icon: I("M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z") },
    { label: "Location", value: locationName, icon: I("M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 10m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0") },
    {
      label: "Purchase",
      value: a.purchases ? (
        <Link
          href={purchasesHref(area, a.purchases.id)}
          className="link-quiet"
        >
          {purchaseLine({
            invoice_no: a.purchases.invoice_no,
            supplier_name: a.purchases.suppliers?.name ?? null,
            purchase_date: a.purchases.purchase_date,
          })}
        </Link>
      ) : null,
      icon: I("M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8"),
    },
    { label: "Case number", value: a.case_number, icon: I("M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.27 6.96L12 12.01l8.73-5.05M12 22.08V12") },
    {
      label: "Purchase cost",
      value: a.purchase_cost != null ? formatMoney(a.purchase_cost) : null,
      icon: I("M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"),
    },
    { label: "Warranty until", value: formatDate(a.warranty_until), icon: I("M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z") },
    { label: "Notes", value: a.notes, icon: I("M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8") },
  ];

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="page-title">{a.name ?? a.asset_tag ?? "Asset"}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {a.asset_tag && (
                <Badge variant="secondary" className="badge bg-page font-mono text-muted">
                  {a.asset_tag}
                </Badge>
              )}
              <Badge variant="secondary" className="badge bg-page capitalize text-muted">
                {a.kind}
              </Badge>
              <StatusBadge status={a.status} />
              {parentKit && (
                <Link
                  href={areaLink(`/inv/assets/${parentKit.id}`)}
                  className="badge bg-info-soft text-info"
                >
                  In kit {parentKit.asset_tag ?? parentKit.name}
                </Link>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <AssetEditor
              asset={a}
              categories={categoryOptions(categories.data ?? [])}
              modelCategoryId={model?.category_id ?? null}
              modelName={modelName}
              locations={locations.data ?? []}
              suppliers={suppliers.data ?? []}
              purchases={purchaseOptions}
            />
            <ConfirmAction
              action={deleteAsset}
              hidden={{ id: a.id }}
              triggerLabel="Delete asset"
              trigger={
                <TrashIcon />
              }
              triggerClassName="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-negative-soft hover:text-negative"
              title={`Delete ${a.name ?? a.asset_tag ?? "this asset"}?`}
              description={`Removes the asset from the inventory${plannedOn ? ` and takes it off ${plannedOn} project ${plannedOn === 1 ? "gear list" : "gear lists"}` : ""}. Its record and photos stay in the database and the Log, so it can be restored from Supabase if ever needed.`}
            />
          </div>
        </div>
      </div>

      {a.asset_tag && (
        <AssetLabel
          assetTag={a.asset_tag}
          name={a.name}
          modelName={modelName}
          serialNumber={a.serial_number}
          org={orgName}
          assetId={a.id}
          labelBasePath={areaLink("/inv/assets")}
        />
      )}

      <section className="card">
        <h2 className="card-title mb-3">Details</h2>
        <DetailGrid rows={rows} />
      </section>

      {a.kind === "kit" && (
        <section className="card">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="card-title flex items-center gap-2">
              Contents
              <Badge variant="secondary" className="badge bg-page text-muted">{kitItems.length}</Badge>
            </h2>
            <Link
              href={areaLink(`/inv/kits/${a.id}`)}
              className="link-quiet"
            >
              Manage kit
            </Link>
          </div>

          {kitItems.length === 0 ? (
            <p className="muted py-2">This kit is empty.</p>
          ) : (
            <ul className="row-divide">
              {kitItems.map((item) => (
                <li key={item.id}>
                  <Link
                    href={areaLink(`/inv/assets/${item.id}`)}
                    className="flex items-center gap-2.5 py-2.5 transition-colors hover:text-brand"
                  >
                    <span className="font-mono text-xs text-muted">
                      {item.asset_tag}
                    </span>
                    <span className="truncate text-sm text-ink">
                      {item.name ?? "—"}
                    </span>
                    {item.models?.name && (
                      <span className="hidden truncate text-xs text-muted sm:inline">
                        {item.models.name}
                      </span>
                    )}
                    <Badge variant="secondary" className="ml-auto badge bg-page capitalize text-muted">
                      {item.kind}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="card">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="card-title">Maintenance</h2>
          <Link
            href={areaLink("/inv/maintenance")}
            className="link-quiet"
          >
            All maintenance
          </Link>
        </div>

        {(schedules.data ?? []).length === 0 ? (
          <p className="muted">No recurring maintenance scheduled.</p>
        ) : (
          <ul className="row-divide">
            {(schedules.data ?? []).map((schedule) => (
              <li key={schedule.id} className="py-3">
                {maint === schedule.id ? (
                  <form
                    action={updateSchedule}
                    className="form-stack"
                  >
                    <input type="hidden" name="id" value={schedule.id} />
                    <input
                      type="hidden"
                      name="return_to"
                      value={areaLink(`/inv/assets/${a.id}`)}
                    />
                    <div className="form-grid">
                      <label>
                        <span className="label">Name</span>
                        <Input
                          name="name"
                          defaultValue={schedule.name}
                          placeholder="e.g. Battery check"
                          required
                          maxLength={120}
                          className="input"
                        />
                      </label>
                      <div>
                        <span className="label">Type</span>
                        <SelectMenu
                          name="type"
                          ariaLabel="Type"
                          defaultValue={schedule.type}
                          capitalize
                          options={MAINT_TYPES.map((type) => ({
                            value: type,
                            label: type.replace("_", " "),
                          }))}
                        />
                      </div>
                      <div>
                        <span className="label">Frequency</span>
                        <SelectMenu
                          name="frequency"
                          ariaLabel="Frequency"
                          defaultValue={schedule.frequency}
                          capitalize
                          options={FREQUENCIES.map((frequency) => ({
                            value: frequency,
                            label: frequency,
                          }))}
                        />
                      </div>
                      <label>
                        <span className="label">Every (n)</span>
                        <Input
                          name="interval"
                          type="number"
                          min={1}
                          max={365}
                          defaultValue={schedule.interval}
                          placeholder="e.g. 7"
                          className="input"
                        />
                      </label>
                      <label>
                        <span className="label">Next due</span>
                        <DateField
                          name="next_due_date"
                          type="date"
                          defaultValue={schedule.next_due_date ?? ""}
                        />
                      </label>
                    </div>
                    <label>
                      <span className="label">Notes</span>
                      <Textarea
                        name="notes"
                        rows={2}
                        defaultValue={schedule.notes ?? ""}
                        placeholder="Parts used, follow-ups…"
                        className="input"
                      />
                    </label>
                    <div className="form-actions">
                      <Link
                        href={areaLink(`/inv/assets/${a.id}`)}
                        className="btn-ghost"
                      >
                        Cancel
                      </Link>
                      <Button className="btn-primary">Save schedule</Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm text-ink">
                        {schedule.name}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {schedule.frequency} · every {schedule.interval} ·
                        due {formatWhen(schedule.next_due_date) ?? "—"}
                      </p>
                    </div>
                    <Link
                      href={areaLink(`/inv/assets/${a.id}?maint=${schedule.id}`)}
                      className="link-quiet shrink-0"
                    >
                      Edit
                    </Link>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <details className="form-section mt-5">
          <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-md border border-line bg-white px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-page [&::-webkit-details-marker]:hidden">
            Past maintenance logs ({(records.data ?? []).length})
          </summary>
          {(records.data ?? []).length === 0 ? (
            <p className="muted mt-3">No maintenance logged yet.</p>
          ) : (
            <ul className="row-divide mt-3">
              {(records.data ?? []).map((record) => (
                <li
                  key={record.id}
                  className="flex items-baseline justify-between gap-4 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <span className="capitalize text-ink">
                      {record.type.replace("_", " ")}
                    </span>
                    {record.description && (
                      <span className="text-muted">
                        {" "}
                        — {record.description}
                      </span>
                    )}
                    {(record.performed_by || record.cost != null) && (
                      <span className="mt-0.5 block text-xs text-muted">
                        {[
                          record.performed_by,
                          record.cost != null ? formatMoney(record.cost) : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-xs text-muted">
                    {formatWhen(record.date) ?? "—"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </details>
      </section>

      <section className="card">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="card-title flex items-center gap-2">
            Booked
            <Badge variant="secondary" className="badge bg-page text-muted">
              {(bookings ?? []).length}
            </Badge>
          </h2>
        </div>
        {(bookings ?? []).length === 0 ? (
          <p className="muted py-2">Not on any upcoming project.</p>
        ) : (
          <ul className="row-divide">
            {(bookings ?? []).map((row) => {
              const project = row.projects as unknown as {
                id: string;
                job_id: string;
                event_name: string | null;
                load_in_date: string | null;
                load_out_date: string | null;
                clients: { name: string | null } | null;
              };
              return (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <Link
                      href={areaLink(`/inv/projects/${project.id}`)}
                      className="font-mono text-[13px] font-medium text-brand hover:underline"
                    >
                      {project.job_id}
                    </Link>
                    <span className="text-muted">
                      {" "}
                      {[project.clients?.name, project.event_name]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </span>
                  </div>
                  <span className="text-xs text-muted">
                    {formatDate(project.load_in_date) ?? "?"} →{" "}
                    {formatDate(project.load_out_date) ?? "?"} · qty{" "}
                    {row.quantity}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {a.kind === "bulk" && (
        <section className="card">
          <h2 className="card-title mb-3">Stock history</h2>
          {(movements.data ?? []).length === 0 ? (
            <p className="muted py-2">
              No quantity changes since this record started.
            </p>
          ) : (
            <ul className="row-divide">
              {(movements.data ?? []).map((movement) => (
                <li
                  key={movement.id}
                  className="flex items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <span
                    className={
                      movement.delta > 0
                        ? "font-medium text-positive"
                        : "font-medium text-negative"
                    }
                  >
                    {movement.delta > 0 ? "+" : ""}
                    {movement.delta}
                  </span>
                  <span className="flex-1 px-2 capitalize text-muted">
                    {movement.reason}
                  </span>
                  <span className="text-xs text-muted">
                    {formatWhen(movement.created_at) ?? "—"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="card">
        <h2 className="card-title mb-3">Documents</h2>
        {(documents.data ?? []).length === 0 ? (
          <p className="muted py-2">No invoices, manuals or certificates yet.</p>
        ) : (
          <ul className="row-divide">
            {(documents.data ?? []).map((doc) => (
              <li
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
              >
                <a
                  href={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/asset-documents/${doc.storage_path}`}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 truncate font-medium text-brand hover:underline"
                >
                  {doc.name}
                </a>
                <span className="flex items-center gap-2">
                  <Badge variant="secondary" className="badge bg-page capitalize text-muted">
                    {doc.kind}
                  </Badge>
                  <form action={deleteAssetDocument}>
                    <input type="hidden" name="asset_id" value={a.id} />
                    <input type="hidden" name="id" value={doc.id} />
                    <Button variant="secondary" size="sm"
                      type="submit"
                      className="btn-small text-muted hover:text-negative"
                      aria-label={`Remove ${doc.name}`}
                    >
                      Remove
                    </Button>
                  </form>
                </span>
              </li>
            ))}
          </ul>
        )}

        <form
          action={uploadAssetDocument}
          className="mt-3 flex flex-wrap items-end gap-2"
        >
          <input type="hidden" name="asset_id" value={a.id} />
          <label className="min-w-[10rem] flex-1">
            <span className="label">Name (optional)</span>
            <Input
              name="name"
              maxLength={120}
              placeholder="Defaults to the file name"
              className="input"
            />
          </label>
          <div>
            <span className="label">Type</span>
            <SelectMenu
              name="kind"
              ariaLabel="Type"
              defaultValue="other"
              options={[
                { value: "invoice", label: "Invoice" },
                { value: "manual", label: "Manual" },
                { value: "certificate", label: "Certificate" },
                { value: "other", label: "Other" },
              ]}
            />
          </div>
          <label>
            <span className="label">File</span>
            <input
              type="file"
              name="file"
              required
              accept="application/pdf,image/jpeg,image/png,image/webp,text/plain"
              className="input file:mr-2 file:rounded-md file:border-0 file:bg-page file:px-2 file:py-1 file:text-xs"
            />
          </label>
          <Button variant="secondary" className="btn-ghost">Upload</Button>
        </form>
      </section>

      <section className="card">
        <h2 className="card-title mb-3">Damage</h2>
        {(damage.data ?? []).length === 0 ? (
          <p className="muted py-2">No damage recorded.</p>
        ) : (
          <ul className="row-divide">
            {(damage.data ?? []).map((report) => (
              <li key={report.id} className="py-2.5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-ink">{report.note}</span>
                  <span className="text-xs text-muted">
                    {formatWhen(report.created_at) ?? "—"}
                  </span>
                </div>
                {report.cost != null && (
                  <p className="mt-0.5 text-xs text-muted">
                    Repair cost {formatMoney(report.cost)}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}

        <form
          action={reportDamage}
          className="mt-3 flex flex-wrap items-end gap-2"
        >
          <input type="hidden" name="asset_id" value={a.id} />
          <label className="min-w-[12rem] flex-1">
            <span className="label">What happened</span>
            <Input
              name="damage_note"
              required
              maxLength={1000}
              placeholder="e.g. Cracked lens mount"
              className="input"
            />
          </label>
          <label>
            <span className="label">Repair cost</span>
            <Input
              name="damage_cost"
              type="number"
              step="0.01"
              min={0}
              placeholder="0.00"
              className="input"
            />
          </label>
          <Button variant="secondary" className="btn-ghost">Log damage</Button>
        </form>

        {a.status !== "retired" && (
          <form action={writeOffAsset} className="mt-3">
            <input type="hidden" name="asset_id" value={a.id} />
            <Button variant="secondary" size="sm" className="btn-small text-muted hover:text-negative">
              Write off this unit
            </Button>
          </form>
        )}
      </section>

      <AssetImages assetId={a.id} images={images.data ?? []} />
    </div>
  );
}
