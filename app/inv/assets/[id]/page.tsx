import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/locale";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { formatDate, formatWhen } from "@/lib/when";
import StatusBadge from "@/components/status-badge";
import ConfirmAction from "@/components/confirm-action";
import AssetImages from "./images";
import AssetLabel from "@/components/asset-label";

import AssetEditor from "@/components/asset-editor";
import DateField from "@/components/date-field";
import DetailGrid from "@/components/detail-grid";
import { deleteAsset } from "../actions";
import { updateSchedule } from "@/app/inv/maintenance/actions";
import { categoryOptions } from "@/lib/categories";
import { orgName } from "@/lib/org";
import type { Asset, Frequency, MaintType } from "@/lib/types";
import type { ReactNode } from "react";
import { TrashIcon } from "@/components/icons";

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
  searchParams: Promise<{ edit?: string; maint?: string }>;
}) {
  const { id } = await params;
  const { maint } = await searchParams;
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const supabase = await createServerClient();

  const [asset, categories, locations, suppliers, images, schedules, records] =
    await Promise.all([
      supabase
        .from("assets")
        .select("*, models(id, name), locations(id, name), suppliers(name)")
        .eq("id", id)
        .single(),
      supabase.from("categories").select("*").order("sort_order").order("name"),
      supabase.from("locations").select("id, name").order("name"),
      supabase.from("suppliers").select("id, name").order("name"),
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
    ]);

  if (!asset.data) notFound();
  const a = asset.data;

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
          .select("name, category_id")
          .eq("id", a.model_id)
          .single()
      ).data
    : null;
  const modelName = model?.name ?? null;
  const locationName =
    locations.data?.find((l) => l.id === a.location_id)?.name ?? null;

  const I = (d: string) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d={d} /></svg>
  );
  const rows: { label: string; value: string | null; icon?: ReactNode }[] = [
    { label: "Model", value: modelName, icon: I("M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z") },
    a.kind === "bulk"
      ? {
          label: "Stock",
          value: `${a.quantity} on hand (min ${a.min_stock})`,
          icon: I("M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"),
        }
      : { label: "Serial number", value: a.serial_number, icon: I("M7 20l4-16M17 20l-4-16M2 12h20") },
    { label: "Condition", value: a.condition, icon: I("M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z") },
    { label: "Ownership", value: a.ownership, icon: I("M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z") },
    { label: "Location", value: locationName, icon: I("M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 10m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0") },
    { label: "Supplier", value: a.suppliers?.name ?? null, icon: I("M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75") },
    { label: "Invoice no", value: a.invoice_no, icon: I("M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8") },
    { label: "Case number", value: a.case_number, icon: I("M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.27 6.96L12 12.01l8.73-5.05M12 22.08V12") },
    { label: "Purchase date", value: formatDate(a.purchase_date), icon: I("M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z") },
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
                <span className="badge bg-page font-mono text-muted">
                  {a.asset_tag}
                </span>
              )}
              <span className="badge bg-page capitalize text-muted">
                {a.kind}
              </span>
              <StatusBadge status={a.status} />
              {parentKit && (
                <Link
                  href={areaLink(`/inv/assets/${parentKit.id}`)}
                  className="badge bg-brand-soft text-brand"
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
              <span className="badge bg-page text-muted">{kitItems.length}</span>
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
                    <span className="ml-auto badge bg-page capitalize text-muted">
                      {item.kind}
                    </span>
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
                        <input
                          name="name"
                          defaultValue={schedule.name}
                          placeholder="e.g. Battery check"
                          required
                          maxLength={120}
                          className="input"
                        />
                      </label>
                      <label>
                        <span className="label">Type</span>
                        <select
                          name="type"
                          defaultValue={schedule.type}
                          className="input select capitalize"
                        >
                          {MAINT_TYPES.map((type) => (
                            <option key={type} value={type}>
                              {type.replace("_", " ")}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        <span className="label">Frequency</span>
                        <select
                          name="frequency"
                          defaultValue={schedule.frequency}
                          className="input select capitalize"
                        >
                          {FREQUENCIES.map((frequency) => (
                            <option key={frequency} value={frequency}>
                              {frequency}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        <span className="label">Every (n)</span>
                        <input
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
                      <textarea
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
                      <button className="btn-primary">Save schedule</button>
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

      <AssetImages assetId={a.id} images={images.data ?? []} />
    </div>
  );
}
