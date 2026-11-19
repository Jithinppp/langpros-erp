import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import StatusBadge from "@/components/status-badge";
import ConfirmAction from "@/components/confirm-action";
import { retireDevice, updateDevice } from "../actions";
import type { AssetStatus } from "@/lib/types";

const STATUSES: AssetStatus[] = ["available", "in_repair", "retired"];

export default async function DevicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const supabase = await createServerClient();
  const [{ data: device }, { data: locations }] = await Promise.all([
    supabase
      .from("devices")
      .select(
        "id, code, serial_number, status, notes, location_id, models(name, make, categories(name))",
      )
      .eq("id", id)
      .single(),
    supabase.from("locations").select("id, name").order("name"),
  ]);

  if (!device) notFound();
  const model = device.models as unknown as {
    name: string;
    make: string | null;
    categories: { name: string } | null;
  } | null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/inv/devices" className="link-quiet">
          ← Devices
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="page-title font-mono">{device.code}</h1>
            <p className="muted mt-1 flex items-center gap-2 text-sm">
              {[model?.make, model?.name].filter(Boolean).join(" ")}
              {model?.categories?.name ? ` · ${model.categories.name}` : ""}
              <StatusBadge status={device.status as AssetStatus} />
            </p>
          </div>
          <Link
            href={`/inv/devices/${device.id}/label`}
            className="btn-ghost"
          >
            Print label
          </Link>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <form action={updateDevice} className="card space-y-5">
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
              className="select"
            >
              <option value="">No location</option>
              {(locations ?? []).map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Status</span>
            <select
              name="status"
              defaultValue={device.status}
              className="select"
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status.replace("_", " ")}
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
            maxLength={1000}
            defaultValue={device.notes ?? ""}
            className="input"
          />
        </label>

        <div className="form-actions justify-between">
          <Link href="/inv/devices" className="btn-ghost">
            Cancel
          </Link>
          <button type="submit" className="btn-primary">
            Save changes
          </button>
        </div>
      </form>

      {device.status !== "retired" && (
        <div className="card flex flex-wrap items-center justify-between gap-3">
          <p className="muted text-sm">
            Retiring keeps the unit and its code, but marks it out of use.
          </p>
          <ConfirmAction
            action={retireDevice}
            hidden={{ id: device.id }}
            title="Retire this device?"
            description={`${device.code} stays in the list and keeps its code; it is just marked retired.`}
            confirmLabel="Retire"
            triggerLabel={`Retire ${device.code}`}
            triggerClassName="btn-ghost text-red-700"
            trigger="Retire"
          />
        </div>
      )}
    </div>
  );
}
