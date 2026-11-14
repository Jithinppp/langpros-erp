"use server";

import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { nextDueDate } from "@/lib/maintenance";
import type { Frequency, MaintType } from "@/lib/types";

function str(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}

function num(formData: FormData, key: string): number | null {
  const v = str(formData, key);
  if (v === null) return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

function fail(message: string): never {
  redirect(`/inv/maintenance?error=${encodeURIComponent(message)}`);
}

export async function createSchedule(formData: FormData) {
  const supabase = await createServerClient();
  const assetId = str(formData, "asset_id");
  const name = str(formData, "name");
  if (!assetId || !name) fail("Asset and name are required.");

  const frequency = (str(formData, "frequency") ?? "monthly") as Frequency;
  const interval = num(formData, "interval") ?? 1;
  const explicit = str(formData, "next_due_date");
  const nextDue =
    explicit ?? nextDueDate(new Date(), frequency, interval).toISOString().slice(0, 10);

  const { error } = await supabase.from("maintenance_schedules").insert({
    asset_id: assetId,
    name,
    type: (str(formData, "type") ?? "service") as MaintType,
    frequency,
    interval,
    next_due_date: nextDue,
    notes: str(formData, "notes"),
  });
  if (error) fail(error.message);
  redirect("/inv/maintenance");
}

export async function logRecord(formData: FormData) {
  const supabase = await createServerClient();
  const assetId = str(formData, "asset_id");
  if (!assetId) fail("Asset is required.");
  const scheduleId = str(formData, "schedule_id");
  const date =
    str(formData, "date") ?? new Date().toISOString().slice(0, 10);

  const { error } = await supabase.from("maintenance_records").insert({
    asset_id: assetId,
    schedule_id: scheduleId,
    type: (str(formData, "type") ?? "service") as MaintType,
    date,
    cost: num(formData, "cost"),
    performed_by: str(formData, "performed_by"),
    description: str(formData, "description"),
  });
  if (error) fail(error.message);

  if (scheduleId) {
    const { data: sched } = await supabase
      .from("maintenance_schedules")
      .select("*")
      .eq("id", scheduleId)
      .single();
    if (sched) {
      const next = nextDueDate(
        new Date(`${date}T00:00:00`),
        sched.frequency,
        sched.interval,
      );
      await supabase
        .from("maintenance_schedules")
        .update({
          last_done_date: date,
          next_due_date: next.toISOString().slice(0, 10),
        })
        .eq("id", scheduleId);
    }
  }
  redirect("/inv/maintenance");
}
