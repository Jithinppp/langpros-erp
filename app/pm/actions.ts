"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { formatJobNumber } from "@/lib/jobs";
import { logServerError } from "@/lib/errors";
import type { ProjectStatus } from "@/lib/types";

function fail(message: string): never {
  redirect(`/pm/new?error=${encodeURIComponent(message)}`);
}

function localDay(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function text(formData: FormData, key: string, max: number): string | null {
  const value = formData.get(key)?.toString().trim() ?? "";
  return value ? value.slice(0, max) : null;
}

// Job numbers are date + per-day counter, assigned by the database.
export async function createProject(formData: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "PM") {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const loadIn = text(formData, "load_in_date", 10);
  const loadOut = text(formData, "load_out_date", 10);
  if (loadIn && loadOut && loadOut < loadIn) {
    fail("Load-out can't be before load-in.");
  }

  const { data: n, error: counterError } = await supabase.rpc("next_job_number", {
    p_day: localDay(),
  });
  if (counterError || !n) {
    logServerError("projects.next_job_number", counterError);
    fail("Could not assign a job number. Nothing was saved.");
  }
  const jobId = formatJobNumber(localDay(), n);

  const { data, error } = await supabase
    .from("projects")
    .insert({
      job_id: jobId,
      project_type_id: text(formData, "project_type_id", 36),
      client_id: text(formData, "client_id", 36),
      event_name: text(formData, "event_name", 160),
      load_in_date: loadIn,
      load_out_date: loadOut,
      venue: text(formData, "venue", 160),
      hall_name: text(formData, "hall_name", 120),
      address: text(formData, "address", 240),
      city: text(formData, "city", 120),
      postcode: text(formData, "postcode", 16),
      notes: text(formData, "notes", 500),
      created_by: profile.id,
    })
    .select("id")
    .single();

  if (error || !data) {
    logServerError("projects.create", error);
    fail("Could not save the project.");
  }

  revalidatePath("/pm");
  redirect(`/pm/projects/${data.id}`);
}

export async function createProjectType(formData: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "PM") {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const name = text(formData, "name", 80);
  const code = text(formData, "code", 12)?.toUpperCase() ?? null;
  if (!name) fail("Give the type a name.");
  if (!code || !/^[A-Z0-9_-]{1,12}$/.test(code)) {
    fail("Type codes are up to 12 letters, digits, - or _.");
  }

  const { error } = await supabase
    .from("project_types")
    .insert({ name, code });
  if (error) {
    logServerError("projectTypes.create", error);
    fail(
      error.code === "23505"
        ? "That type code is already used."
        : "Could not save the project type.",
    );
  }

  revalidatePath("/pm/new");
  redirect("/pm/new");
}

export async function updateProject(formData: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "PM") {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const id = text(formData, "id", 36);
  if (!id) fail("Missing project id.");

  const status = formData.get("status")?.toString() as ProjectStatus | undefined;
  if (status) {
    const allowed: ProjectStatus[] = [
      "draft",
      "confirmed",
      "prep",
      "on_site",
      "completed",
      "cancelled",
    ];
    if (!allowed.includes(status)) {
      fail("Unknown status.");
    }
  }

  // Only fields the form actually posted are updated; a status-only change
  // must not wipe the venue details.
  const patch: Record<string, string | ProjectStatus | null> = {};
  if (status) patch.status = status;
  const fields = [
    ["event_name", 160],
    ["venue", 160],
    ["hall_name", 120],
    ["address", 240],
    ["city", 120],
    ["postcode", 16],
    ["notes", 500],
  ] as const;
  for (const [name, max] of fields) {
    if (formData.has(name)) patch[name] = text(formData, name, max);
  }

  const { error } = await supabase
    .from("projects")
    .update(patch)
    .eq("id", id);

  if (error) {
    logServerError("projects.update", error);
    redirect(
      `/pm/projects/${id}?error=${encodeURIComponent("Could not save the changes.")}`,
    );
  }

  revalidatePath(`/pm/projects/${id}`);
  revalidatePath("/pm");
  redirect(`/pm/projects/${id}`);
}
