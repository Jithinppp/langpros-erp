import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import StatusBadge from "@/components/status-badge";
import ConfirmAction from "@/components/confirm-action";
import AssetLabel from "@/components/asset-label";
import SelectMenu from "@/components/select-menu";
import { orgName } from "@/lib/org";
import { formatDate } from "@/lib/when";
import { purchaseLine } from "@/lib/purchases";
import DetailGrid from "@/components/detail-grid";
import { updateDevice, setDeviceStatus } from "../actions";
import type { AssetStatus } from "@/lib/types";
import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Device = {
  id: string;
  code: string;
  serial_number: string | null;
  status: AssetStatus;
  notes: string | null;
  location_id: string | null;
  case_id: string | null;
  created_at: string;
  models: { name: string | null; make: string | null } | null;
  purchases: {
    id: string;
    invoice_no: string | null;
    purchase_date: string | null;
    suppliers: { name: string | null } | null;
  } | null;
};

export default async function DeviceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const supabase = await createServerClient();

  const [{ data: raw }, { data: locations }] = await Promise.all([
    supabase
      .from("numbered_units")
      .select(
        "id, code, serial_number, status, notes, location_id, case_id, created_at, models(name, make), purchases(id, invoice_no, purchase_date, suppliers(name))",
      )
      .eq("id", id)
      .is("deleted_at", null)
      .single(),
    supabase
      .from("locations")
      .select("id, name")
      .is("deleted_at", null)
      .order("name"),
  ]);

  if (!raw) notFound();
  const device = raw as unknown as Device;

  // Effective location: the case's location wins when the unit lives in a case.
  let caseRow: { code: string; location_id: string | null } | null = null;
  if (device.case_id) {
    const { data } = await supabase
      .from("unit_cases")
      .select("code, location_id")
      .is("deleted_at", null)
      .eq("id", device.case_id)
      .single();
    caseRow = data as { code: string; location_id: string | null } | null;
  }
  const effectiveLocationId = caseRow?.location_id ?? device.location_id;
  const locationName =
    locations?.find((location) => location.id === effectiveLocationId)?.name ??
    null;
  const locationViaCase = caseRow && caseRow.location_id ? caseRow.code : null;

  const modelName =
    [device.models?.make, device.models?.name].filter(Boolean).join(" ") || null;
  const retired = device.status === "retired";

  const I = (d: string) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d={d} /></svg>
  );
  const rows: { label: string; value: ReactNode; icon?: ReactNode }[] = [
    { label: "Model", value: modelName, icon: I("M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z") },
    { label: "Serial number", value: device.serial_number, icon: I("M7 20l4-16M17 20l-4-16M2 12h20") },
    { label: "Location", value: locationName ? `${locationName}${locationViaCase ? ` (via ${locationViaCase})` : ""}` : null, icon: I("M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 10m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0") },
    {
      label: "Purchase",
      value: device.purchases ? (
        <Link
          href={areaLink(`/inv/purchases/${device.purchases.id}`)}
          className="link-quiet"
        >
          {purchaseLine({
            invoice_no: device.purchases.invoice_no,
            supplier_name: device.purchases.suppliers?.name ?? null,
            purchase_date: device.purchases.purchase_date,
          })}
        </Link>
      ) : null,
      icon: I("M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6"),
    },
    { label: "Added", value: formatDate(device.created_at), icon: I("M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z") },
    { label: "Notes", value: device.notes, icon: I("M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8") },
  ];

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="page-title font-mono">{device.code}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {modelName && (
                <Badge variant="secondary" className="badge bg-page text-muted">{modelName}</Badge>
              )}
              <StatusBadge status={device.status} />
            </div>
          </div>

          <ConfirmAction
            action={setDeviceStatus}
            hidden={{ id: device.id, status: retired ? "available" : "retired" }}
            triggerLabel={retired ? "Reinstate unit" : "Retire unit"}
            trigger={retired ? "Reinstate unit" : "Retire unit"}
            triggerClassName="btn-outline-danger"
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

      <AssetLabel
        assetTag={device.code}
        name={null}
        modelName={modelName}
        serialNumber={device.serial_number}
        org={orgName}
        assetId={device.id}
        labelBasePath={areaLink("/inv/devices")}
      />

      <section className="card">
        <h2 className="card-title mb-3">Details</h2>
        <DetailGrid rows={rows} />
      </section>

      <section className="card">
        <h2 className="card-title mb-3">Edit</h2>
        <form action={updateDevice} className="form-stack">
          <input type="hidden" name="id" value={device.id} />
          <div className="form-grid">
            <label>
              <span className="label">Serial number</span>
              <Input
                name="serial_number"
                defaultValue={device.serial_number ?? ""}
                placeholder="e.g. SN-123456"
                maxLength={120}
                className="input"
              />
            </label>
            <div>
              <span className="label">Location</span>
              <SelectMenu
                name="location_id"
                ariaLabel="Location"
                defaultValue={device.location_id ?? ""}
                options={[
                  { value: "", label: "— none —" },
                  ...(locations ?? []).map((location) => ({
                    value: location.id,
                    label: location.name,
                  })),
                ]}
              />
            </div>
          </div>
          <label>
            <span className="label">Notes</span>
            <Textarea
              name="notes"
              rows={2}
              maxLength={500}
              defaultValue={device.notes ?? ""}
              placeholder="Anything worth flagging"
              className="input"
            />
          </label>
          <div className="form-actions justify-end">
            <Button>Save changes</Button>
          </div>
        </form>
      </section>
    </div>
  );
}
