import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import StatusBadge from "@/components/status-badge";
import ConfirmAction from "@/components/confirm-action";
import AssetForm from "../form";
import AssetImages from "./images";
import AssetLabel from "@/components/asset-label";
import { updateAsset, deleteAsset } from "../actions";
import { logRecord, updateSchedule } from "@/app/inv/maintenance/actions";
import { formatDate } from "@/lib/maintenance";
import { categoryOptions } from "@/lib/categories";
import { orgName } from "@/lib/org";
import type { Asset, Frequency, MaintType } from "@/lib/types";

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

function Row({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-2.5">
      <dt className="shrink-0 text-[13px] text-muted">{label}</dt>
      <dd className="text-right text-[13px] font-medium text-ink">{value}</dd>
    </div>
  );
}

export default async function AssetDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string; maint?: string; error?: string }>;
}) {
  const { id } = await params;
  const { edit, maint, error } = await searchParams;
  const editing = edit === "1";
  const supabase = await createServerClient();

  const [asset, categories, locations, images, schedules, records] =
    await Promise.all([
      supabase
        .from("assets")
        .select("*, models(id, name), locations(id, name)")
        .eq("id", id)
        .single(),
      supabase.from("categories").select("*").order("name"),
      supabase.from("locations").select("id, name").order("name"),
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

  const rows: { label: string; value: string | null }[] = [
    { label: "Model", value: modelName },
    a.kind === "bulk"
      ? {
          label: "Stock",
          value: `${a.quantity} on hand (min ${a.min_stock})`,
        }
      : { label: "Serial number", value: a.serial_number },
    { label: "Condition", value: a.condition },
    { label: "Ownership", value: a.ownership },
    { label: "Location", value: locationName },
    { label: "Vendor", value: a.vendor },
    { label: "Invoice no", value: a.invoice_no },
    { label: "Case number", value: a.case_number },
    { label: "Purchase date", value: a.purchase_date },
    {
      label: "Purchase cost",
      value: a.purchase_cost != null ? `$${a.purchase_cost}` : null,
    },
    { label: "Warranty until", value: a.warranty_until },
    { label: "Notes", value: a.notes },
  ];
  const filled = rows.filter((row) => row.value);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href={
            parentKit
              ? `/inv/assets/${parentKit.id}`
              : a.kind === "kit"
                ? "/inv/kits"
                : "/inv/assets"
          }
          className="link-quiet"
        >
          {parentKit
            ? `← ${parentKit.name ?? parentKit.asset_tag ?? "Kit"}`
            : a.kind === "kit"
              ? "← Kits"
              : "← Assets"}
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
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
                  href={`/inv/assets/${parentKit.id}`}
                  className="badge bg-brand-soft text-brand"
                >
                  In kit {parentKit.asset_tag ?? parentKit.name}
                </Link>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {editing ? (
              <button
                type="submit"
                form="asset-form"
                className="inline-flex min-h-9 items-center rounded-[10px] bg-brand px-3 text-[13px] font-semibold text-white transition-colors hover:bg-brand-dark"
              >
                Save
              </button>
            ) : (
              <Link
                href={`/inv/assets/${a.id}?edit=1`}
                className="inline-flex min-h-9 items-center rounded-[10px] border border-line bg-white px-3 text-[13px] font-medium text-ink transition-colors hover:bg-page"
              >
                Edit
              </Link>
            )}
            <ConfirmAction
              action={deleteAsset}
              hidden={{ id: a.id }}
              trigger="Delete asset"
              triggerClassName="inline-flex min-h-9 items-center rounded-[10px] border border-[#f4c7c3] bg-white px-3 text-[13px] font-medium text-[#d92d20] transition-colors hover:bg-[#fdecea]"
              title={`Delete ${a.name ?? a.asset_tag ?? "this asset"}?`}
              description="Permanently removes the asset and its photos. This cannot be undone."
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
        />
      )}

      {editing ? (
        <div className="card">
          <AssetForm
            action={updateAsset}
            initial={a}
            categories={categoryOptions(categories.data ?? [])}
            modelCategoryId={model?.category_id ?? null}
            modelName={modelName}
            locations={locations.data ?? []}
            submitLabel="Save changes"
            cancelHref={`/inv/assets/${a.id}`}
          />
        </div>
      ) : (
        <section className="card">
          <h2 className="card-title">Details</h2>
          {filled.length === 0 ? (
            <p className="muted mt-2">No details recorded yet.</p>
          ) : (
            <dl className="mt-1 row-divide">
              {filled.map((row) => (
                <Row key={row.label} label={row.label} value={row.value} />
              ))}
            </dl>
          )}
        </section>
      )}

      {a.kind === "kit" && (
        <section className="card">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="card-title flex items-center gap-2">
              Contents
              <span className="badge bg-page text-muted">{kitItems.length}</span>
            </h2>
            <Link
              href={`/inv/kits/${a.id}`}
              className="text-xs font-medium text-muted transition-colors hover:text-brand"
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
                    href={`/inv/assets/${item.id}`}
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

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="card">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="card-title">Maintenance</h2>
          <Link
            href="/inv/maintenance"
            className="text-xs font-medium text-muted transition-colors hover:text-brand"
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
                      value={`/inv/assets/${a.id}`}
                    />
                    <div className="form-grid">
                      <label>
                        <span className="label">Name</span>
                        <input
                          name="name"
                          defaultValue={schedule.name}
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
                          className="input"
                        />
                      </label>
                      <label>
                        <span className="label">Next due</span>
                        <input
                          name="next_due_date"
                          type="date"
                          defaultValue={schedule.next_due_date ?? ""}
                          className="input"
                        />
                      </label>
                    </div>
                    <label>
                      <span className="label">Notes</span>
                      <textarea
                        name="notes"
                        rows={2}
                        defaultValue={schedule.notes ?? ""}
                        className="input"
                      />
                    </label>
                    <div className="form-actions">
                      <button className="btn-primary">Save schedule</button>
                      <Link
                        href={`/inv/assets/${a.id}`}
                        className="btn-ghost"
                      >
                        Cancel
                      </Link>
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
                        due {schedule.next_due_date ?? "—"}
                      </p>
                    </div>
                    <Link
                      href={`/inv/assets/${a.id}?maint=${schedule.id}`}
                      className="shrink-0 text-xs font-medium text-muted transition-colors hover:text-brand"
                    >
                      Edit
                    </Link>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="form-section mt-5">
          <p className="section-label">History</p>
          {(records.data ?? []).length === 0 ? (
            <p className="muted">No maintenance logged yet.</p>
          ) : (
            <ul className="row-divide">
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
                          record.cost != null ? `$${record.cost}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-xs text-muted">
                    {record.date}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form action={logRecord} className="form-stack form-section mt-5">
          <p className="section-label">Log a record</p>
          <input type="hidden" name="asset_id" value={a.id} />
          <input
            type="hidden"
            name="return_to"
            value={`/inv/assets/${a.id}`}
          />
          <div className="form-grid">
            <label>
              <span className="label">Type</span>
              <select name="type" className="input select capitalize">
                {MAINT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type.replace("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Date</span>
              <input
                name="date"
                type="date"
                defaultValue={formatDate(new Date())}
                className="input"
              />
            </label>
            <label>
              <span className="label">Cost</span>
              <input
                name="cost"
                type="number"
                step="0.01"
                min={0}
                className="input"
              />
            </label>
            <label>
              <span className="label">Performed by</span>
              <input name="performed_by" maxLength={120} className="input" />
            </label>
          </div>
          <label>
            <span className="label">Description</span>
            <textarea
              name="description"
              rows={2}
              maxLength={1000}
              className="input"
            />
          </label>
          <div className="form-actions">
            <button className="btn-primary">Log record</button>
          </div>
        </form>
      </section>

      <AssetImages assetId={a.id} images={images.data ?? []} />
    </div>
  );
}
