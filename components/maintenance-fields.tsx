"use client";

import { useActionState } from "react";
import {
  createSchedule,
  logRecord,
  type MaintenanceFormState,
} from "@/app/inv/maintenance/actions";
import AssetPicker from "@/components/asset-picker";
import DateField from "@/components/date-field";
import SelectMenu from "@/components/select-menu";
import { useCloseOnSaved, useEntityModal } from "@/components/entity-modal";

const TYPES = ["repair", "service", "inspection", "safety_test"] as const;
const FREQUENCIES = [
  "daily",
  "weekly",
  "monthly",
  "quarterly",
  "yearly",
] as const;

// The two maintenance buttons: log a one-off record, or set up the
// recurring schedule that advances itself as records land.
export function LogMaintenanceFields() {
  const { close } = useEntityModal();
  const [state, formAction, pending] = useActionState<
    MaintenanceFormState,
    FormData
  >(logRecord, undefined);

  useCloseOnSaved(state, "Maintenance logged");

  return (
    <form action={formAction} className="form-stack">
      <AssetPicker name="asset_id" label="Asset" />
      <div className="form-grid">
        <div>
          <span className="label">Type</span>
          <SelectMenu
            name="type"
            ariaLabel="Type"
            defaultValue="repair"
            capitalize
            options={TYPES.map((type) => ({
              value: type,
              label: type.replace("_", " "),
            }))}
          />
        </div>
        <label>
          <span className="label">Date</span>
          <DateField name="date" type="date" />
        </label>
      </div>
      <div className="form-grid">
        <label>
          <span className="label">Cost</span>
          <input name="cost" type="number" min={0} placeholder="0.00" className="input" />
        </label>
        <label>
          <span className="label">Performed by</span>
          <input name="performed_by" maxLength={120} placeholder="Who did it" className="input" />
        </label>
      </div>
      <label>
        <span className="label">Description</span>
        <textarea name="description" rows={2} maxLength={1000} placeholder="What was done" className="input" />
      </label>

      {state?.error && <p role="alert" className="text-sm text-negative">{state.error}</p>}

      <div className="form-actions">
        <button type="button" onClick={close} className="btn-ghost">
          Cancel
        </button>
        <button disabled={pending} className="btn-primary">
          {pending ? "Saving…" : "Log maintenance"}
        </button>
      </div>
    </form>
  );
}

export function RecurringScheduleFields() {
  const { close } = useEntityModal();
  const [state, formAction, pending] = useActionState<
    MaintenanceFormState,
    FormData
  >(createSchedule, undefined);

  useCloseOnSaved(state, "Schedule saved");

  return (
    <form action={formAction} className="form-stack">
      <AssetPicker name="asset_id" label="Asset" />
      <label>
        <span className="label">Name</span>
        <input
          name="name"
          placeholder="e.g. Battery check"
          required
          maxLength={120}
          className="input"
        />
      </label>
      <div className="form-grid">
        <div>
          <span className="label">Type</span>
          <SelectMenu
            name="type"
            ariaLabel="Type"
            defaultValue="repair"
            capitalize
            options={TYPES.map((type) => ({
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
            defaultValue="monthly"
            capitalize
            options={FREQUENCIES.map((frequency) => ({
              value: frequency,
              label: frequency,
            }))}
          />
        </div>
      </div>
      <div className="form-grid">
        <label>
          <span className="label">Every (n)</span>
          <input name="interval" type="number" min={1} max={365} defaultValue={1} placeholder="e.g. 1" className="input" />
        </label>
        <label>
          <span className="label">First due</span>
          <DateField name="next_due_date" type="date" />
        </label>
      </div>
      <label>
        <span className="label">Notes</span>
        <textarea name="notes" rows={2} maxLength={1000} placeholder="Parts used, follow-ups…" className="input" />
      </label>

      {state?.error && <p role="alert" className="text-sm text-negative">{state.error}</p>}

      <div className="form-actions">
        <button type="button" onClick={close} className="btn-ghost">
          Cancel
        </button>
        <button disabled={pending} className="btn-primary">
          {pending ? "Saving…" : "Create schedule"}
        </button>
      </div>
    </form>
  );
}
