import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import StatusBadge from "@/components/status-badge";
import ConfirmAction from "@/components/confirm-action";
import AssetLabel from "@/components/asset-label";
import { orgName } from "@/lib/org";
import { updateDevice, setDeviceStatus } from "../actions";
import type { AssetStatus } from "@/lib/types";

type Device = {
  id: string;
  code: string;
  serial_number: string | null;
  status: AssetStatus;
  notes: string | null;
  location_id: string | null;
  created_at: string;
  models: { name: string | null; make: string | null } | null;
};

export default async function DeviceDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const supabase = await createServerClient();

  const [{ data: raw }, { data: locations }] = await Promise.all([
    supabase
      .from("devices")
      .select(
        "id, code, serial_number, status, notes, location_id, created_at, models(name, make)",
      )
      .eq("id", id)
      .single(),
    supabase.from("locations").select("id, name").order("name"),
  ]);

  if (!raw) notFound();
  const device = raw as unknown as Device;
  const modelName =
    [device.models?.make, device.models?.name].filter(Boolean).join(" ") || null;
  const locationName =
    locations?.find((location) => location.id === device.location_id)?.name ??
    null;
  const retired = device.status === "retired";

  const rows: { label: string; value: string | null }[] = [
    { label: "Model", value: modelName },
    { label: "Serial number", value: device.serial_number },
    { label: "Location", value: locationName },
    { label: "Added", value: device.created_at.slice(0, 10) },
    { label: "Notes", value: device.notes },
  ];
  const filled = rows.filter((row) => row.value);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/inv/devices" className="link-quiet">
          ← Devices
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="page-title font-mono">{device.code}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {modelName && (
                <span className="badge bg-page text-muted">{modelName}</span>
              )}
              <StatusBadge status={device.status} />
            </div>
          </div>

          <ConfirmAction
            action={setDeviceStatus}
            hidden={{ id: device.id, status: retired ? "available" : "retired" }}
            trigger={retired ? "Reinstate unit" : "Retire unit"}
            triggerClassName="inline-flex min-h-9 items-center rounded-[10px] border border-[#f4c7c3] bg-white px-3 text-[13px] font-medium text-[#d92d20] transition-colors hover:bg-[#fdecea]"
            title={`${retired ? "Reinstate" : "Retire"} ${device.code}?`}
            description={
              retired
                ? "The unit goes back into service as available."
                : "The unit keeps its code but is marked out of service. You can reinstate it later."
            }
            confirmLabel={retired ? "Reinstate" : "Retire"}
            danger={!retired}
          />
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <AssetLabel
        assetTag={device.code}
        name={null}
        modelName={modelName}
        serialNumber={device.serial_number}
        org={orgName}
        assetId={device.id}
        labelBasePath="/inv/devices"
      />

      <section className="card">
        <h2 className="card-title">Details</h2>
        {filled.length === 0 ? (
          <p className="muted mt-2">No details recorded yet.</p>
        ) : (
          <dl className="mt-1 row-divide">
            {filled.map((row) => (
              <div
                key={row.label}
                className="flex items-baseline justify-between gap-6 py-2.5"
              >
                <dt className="shrink-0 text-[13px] text-muted">{row.label}</dt>
                <dd className="text-right text-[13px] font-medium text-ink">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section className="card">
        <h2 className="card-title mb-3">Edit</h2>
        <form action={updateDevice} className="form-stack">
          <input type="hidden" name="id" value={device.id} />
          <div className="form-grid">
            <label>
              <span className="label">Serial number</span>
              <input
                name="serial_number"
                defaultValue={device.serial_number ?? ""}
                maxLength={120}
                className="input"
              />
            </label>
            <label>
              <span className="label">Location</span>
              <select
                name="location_id"
                defaultValue={device.location_id ?? ""}
                className="input select"
              >
                <option value="">— none —</option>
                {(locations ?? []).map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            <span className="label">Notes</span>
            <textarea
              name="notes"
              rows={2}
              maxLength={500}
              defaultValue={device.notes ?? ""}
              className="input"
            />
          </label>
          <div className="form-actions">
            <Link href="/inv/devices" className="btn-ghost">
              Back to devices
            </Link>
            <button className="btn-primary">Save changes</button>
          </div>
        </form>
      </section>
    </div>
  );
}
