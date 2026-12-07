"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { nextDueDate, formatDate } from "@/lib/maintenance";
import { companyDay } from "@/lib/when";
import { FREQUENCIES, MAINT_TYPES, type Frequency, type MaintType } from "@/lib/types";
import {
  ValidationError,
  date,
  number,
  oneOf,
  requiredText,
  text,
} from "@/lib/validate";
import { logServerError } from "@/lib/errors";
import { areaPath } from "@/lib/area.server";

export type MaintenanceFormState = { error?: string } | undefined;

async function fail(message: string, path = "/inv/maintenance"): Promise<never> {
  const sep = path.includes("?") ? "&" : "?";
  redirect(await areaPath(`${path}${sep}error=${encodeURIComponent(message)}`));
}

// Only same-app paths are allowed back, so a crafted form can't turn a
// redirect into an open redirect.
function back(formData: FormData, fallback = "/inv/maintenance"): string {
  const to = text(formData, "return_to");
  return to && /^\/(inv|pm|pm-inv)\/[A-Za-z0-9/_\-?=&%.]*$/.test(to)
    ? to
    : fallback;
}

export async function createSchedule(
  _prev: MaintenanceFormState,
  formData: FormData,
): Promise<MaintenanceFormState> {
  const supabase = await createServerClient();
  try {
    const assetId = requiredText(formData, "asset_id", "Asset");
    const name = requiredText(formData, "name", "Schedule name", 120);

    const frequency = oneOf<Frequency>(
      formData,
      "frequency",
      "Frequency",
      FREQUENCIES,
      "monthly",
    );
    const interval =
      number(formData, "interval", "Every (n)", { min: 1, max: 365, integer: true }) ?? 1;
    const explicit = date(formData, "next_due_date", "First due");
    const nextDue =
      explicit ??
      formatDate(
        nextDueDate(new Date(`${companyDay()}T00:00:00`), frequency, interval),
      );

    const { error } = await supabase.from("maintenance_schedules").insert({
      asset_id: assetId,
      name,
      type: oneOf<MaintType>(formData, "type", "Type", MAINT_TYPES, "service"),
      frequency,
      interval,
      next_due_date: nextDue,
      notes: text(formData, "notes", 1000),
    });
    if (error) {
      logServerError("maintenance.createSchedule", error);
      return { error: "Could not save the schedule." };
    }
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }
  revalidatePath("/inv/maintenance");
  return {};
}

export async function logRecord(
  _prev: MaintenanceFormState,
  formData: FormData,
): Promise<MaintenanceFormState> {
  const supabase = await createServerClient();

  try {
    const assetId = requiredText(formData, "asset_id", "Asset");
    const scheduleId = text(formData, "schedule_id");
    const recordDate = date(formData, "date", "Date") ?? companyDay();

    const { error } = await supabase.from("maintenance_records").insert({
      asset_id: assetId,
      schedule_id: scheduleId,
      type: oneOf<MaintType>(formData, "type", "Type", MAINT_TYPES, "service"),
      date: recordDate,
      cost: number(formData, "cost", "Cost", { min: 0, max: 100000000 }),
      performed_by: text(formData, "performed_by", 120),
      description: text(formData, "description", 1000),
    });
    if (error) {
      logServerError("maintenance.logRecord", error);
      return { error: "Could not log the record." };
    }

    if (scheduleId) {
      const { data: sched } = await supabase
        .from("maintenance_schedules")
        .select("*")
        .eq("id", scheduleId)
        .single();
      // Only advance the schedule when the logged record is not older than the
      // last completed one — backfilling an old record must not rewind due dates.
      if (sched && (!sched.last_done_date || recordDate >= sched.last_done_date)) {
        const next = nextDueDate(
          new Date(`${recordDate}T00:00:00`),
          sched.frequency,
          sched.interval,
        );
        await supabase
          .from("maintenance_schedules")
          .update({
            last_done_date: recordDate,
            next_due_date: formatDate(next),
          })
          .eq("id", scheduleId);
      }
    }
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }
  revalidatePath("/inv/maintenance");
  return {};
}

export async function updateSchedule(formData: FormData) {
  const supabase = await createServerClient();
  const id = text(formData, "id");
  const to = back(formData);
  if (!id) return fail("Missing schedule.", to);

  try {
    const name = requiredText(formData, "name", "Schedule name", 120);
    const frequency = oneOf<Frequency>(
      formData,
      "frequency",
      "Frequency",
      FREQUENCIES,
      "monthly",
    );
    const interval =
      number(formData, "interval", "Every (n)", { min: 1, max: 365, integer: true }) ?? 1;
    const explicit = date(formData, "next_due_date", "Next due");
    const nextDue =
      explicit ??
      formatDate(
        nextDueDate(new Date(`${companyDay()}T00:00:00`), frequency, interval),
      );

    const { error } = await supabase
      .from("maintenance_schedules")
      .update({
        name,
        type: oneOf<MaintType>(formData, "type", "Type", MAINT_TYPES, "service"),
        frequency,
        interval,
        next_due_date: nextDue,
        notes: text(formData, "notes", 1000),
      })
      .eq("id", id);
    if (error) {
      logServerError("maintenance.updateSchedule", error);
      return fail("Could not save the changes.", to);
    }
  } catch (e) {
    if (e instanceof ValidationError) return fail(e.message, to);
    throw e;
  }
  revalidatePath(to);
  redirect(await areaPath(to));
}
