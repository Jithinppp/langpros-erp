"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { getProfile } from "@/lib/auth";
import { formatJobNumber } from "@/lib/jobs";
import { isProjectColor, rotateColor } from "@/lib/colors";
import { windowsOverlap, validateProjectDates } from "@/lib/schedule";
import { kitFamily } from "@/lib/kits";
import { companyDay, formatDate } from "@/lib/when";
import { areaPath } from "@/lib/area.server";
import { isPmLike } from "@/lib/roles";
import { logServerError, friendlyDbError } from "@/lib/errors";
import { subrentLimitError } from "@/lib/subrent";
import { serializedPartialError } from "@/lib/serialized-grouping";
import { text, dateTime, ValidationError } from "@/lib/validate";
import {
  clientFormSchema,
  parseContacts,
  firstIssue,
  lineFormSchema,
  projectFormSchema,
  projectTypeFormSchema,
  venueFormSchema,
} from "@/lib/forms";
import type { ProjectStatus } from "@/lib/types";

// Inline form state: the error renders next to the field it names.
export type FormState =
  | { error?: string; field?: string; receipt?: string }
  | undefined;

async function fail(message: string, path = "/pm/new"): Promise<never> {
  redirect(await areaPath(`${path}?error=${encodeURIComponent(message)}`));
}

const PROJECT_DATE_FIELDS = [
  ["load_in_date", "Load-in"],
  ["load_out_date", "Load-out"],
  ["event_start_date", "Event start"],
  ["event_end_date", "Event end"],
] as const;

type ProjectDates = {
  load_in_date: string | null;
  load_out_date: string | null;
  event_start_date: string | null;
  event_end_date: string | null;
};

// Format check first, so a garbage value never reaches Postgres. A blank
// optional field is null.
function readProjectDates(
  formData: FormData,
): ProjectDates | { error: string; field: string } {
  const out: ProjectDates = {
    load_in_date: null,
    load_out_date: null,
    event_start_date: null,
    event_end_date: null,
  };
  for (const [key, label] of PROJECT_DATE_FIELDS) {
    try {
      out[key] = dateTime(formData, key, label);
    } catch (e) {
      if (e instanceof ValidationError) return { field: key, error: e.message };
      throw e;
    }
  }
  return out;
}

// Job numbers are date + per-day counter, assigned by the database.
export async function createProject(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const dates = readProjectDates(formData);
  if ("error" in dates) return dates;
  const {
    load_in_date: loadIn,
    load_out_date: loadOut,
    event_start_date: eventStart,
    event_end_date: eventEnd,
  } = dates;
  // Same rules the live form runs, one shared source.
  const dateErrors = validateProjectDates(dates);
  const firstDateError = Object.entries(dateErrors)[0];
  if (firstDateError) {
    return { field: firstDateError[0], error: firstDateError[1] };
  }

  const pickedColor = text(formData, "color", 7);
  const schemaResult = projectFormSchema.safeParse({
    event_name: formData.get("event_name")?.toString() ?? "",
    hall_name: formData.get("hall_name")?.toString() ?? "",
    address: formData.get("address")?.toString() ?? "",
    city: formData.get("city")?.toString() ?? "",
    gmap_url: formData.get("gmap_url")?.toString() ?? "",
    notes: formData.get("notes")?.toString() ?? "",
    color: pickedColor ?? "",
  });
  const schemaError = firstIssue(schemaResult);
  if (schemaError) {
    return { field: schemaError.field, error: schemaError.error };
  }

  const { data: n, error: counterError } = await supabase.rpc("next_job_number", {
    p_day: companyDay(),
  });
  if (counterError || !n) {
    logServerError("projects.next_job_number", counterError);
    return { error: "Could not assign a job number. Nothing was saved." };
  }
  const jobId = formatJobNumber(companyDay(), n);
  // No colour picked: rotate through the palette by job number so a
  // calendar full of shows reads without anyone choosing swatches.
  const color = isProjectColor(pickedColor) ? pickedColor : rotateColor(n);

  const { data, error } = await supabase
    .from("projects")
    .insert({
      job_id: jobId,
      color,
      project_type_id: text(formData, "project_type_id", 36),
      client_id: text(formData, "client_id", 36),
      event_name: text(formData, "event_name", 160),
      event_start_date: eventStart,
      event_end_date: eventEnd,
      load_in_date: loadIn,
      load_out_date: loadOut,
      venue_id: text(formData, "venue_id", 36),
      hall_name: text(formData, "hall_name", 120),
      address: text(formData, "address", 240),
      city: text(formData, "city", 120),
      gmap_url: text(formData, "gmap_url", 500),
      notes: text(formData, "notes", 500),
      created_by: profile.id,
    })
    .select("id")
    .single();

  if (error || !data) {
    logServerError("projects.create", error);
    return {
      error:
        friendlyDbError(error) ??
        "Could not save the project — check the values and try again.",
    };
  }

  revalidatePath("/pm");
  redirect(
    await areaPath(
      `/pm/projects/${data.id}?ok=${encodeURIComponent(`Project created · ${jobId}`)}`,
    ),
  );
}

export async function createProjectType(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const typeIssue = firstIssue(
    projectTypeFormSchema.safeParse({
      name: formData.get("name")?.toString() ?? "",
      code: formData.get("code")?.toString() ?? "",
      description: formData.get("description")?.toString() ?? "",
    }),
  );
  if (typeIssue) {
    return { error: typeIssue.error };
  }

  const { error } = await supabase.from("project_types").insert({
    name: text(formData, "name", 80),
    code: text(formData, "code", 12)?.toUpperCase() ?? null,
    description: text(formData, "description", 500),
  });
  if (error) {
    logServerError("projectTypes.create", error);
    return {
      error:
        error.code === "23505"
          ? "That type code is already used."
          : (friendlyDbError(error) ?? "Could not save the project type."),
    };
  }

  revalidatePath("/pm/utils");
  revalidatePath("/pm/new");
  return {};
}

export async function updateProject(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const id = text(formData, "id", 36);
  if (!id) return { error: "Missing project id." };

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
      return { error: "Unknown status." };
    }
  }

  const dates: Record<string, string | null | undefined> = {};
  for (const [key, label] of PROJECT_DATE_FIELDS) {
    if (!formData.has(key)) {
      dates[key] = undefined;
      continue;
    }
    try {
      dates[key] = dateTime(formData, key, label);
    } catch (e) {
      if (e instanceof ValidationError) return { field: key, error: e.message };
      throw e;
    }
  }
  const loadIn = dates.load_in_date;
  const loadOut = dates.load_out_date;
  const eventStart = dates.event_start_date;
  const eventEnd = dates.event_end_date;
  // Same rules the live form runs, one shared source.
  const dateErrors = validateProjectDates({
    event_start_date: eventStart,
    event_end_date: eventEnd,
    load_in_date: loadIn,
    load_out_date: loadOut,
  });
  const firstDateError = Object.entries(dateErrors)[0];
  if (firstDateError) {
    return { field: firstDateError[0], error: firstDateError[1] };
  }

  const schemaResult = projectFormSchema.safeParse({
    event_name: formData.get("event_name")?.toString() ?? "",
    hall_name: formData.get("hall_name")?.toString() ?? "",
    address: formData.get("address")?.toString() ?? "",
    city: formData.get("city")?.toString() ?? "",
    gmap_url: formData.has("gmap_url")
      ? formData.get("gmap_url")?.toString() ?? ""
      : "https://placeholder-ok.invalid",
    notes: formData.get("notes")?.toString() ?? "",
    color: formData.get("color")?.toString() ?? "#777777",
  });
  const schemaError = firstIssue(schemaResult);
  if (schemaError) {
    return { field: schemaError.field, error: schemaError.error };
  }

  // Moving the load window can put an exclusive item on two jobs. Only the
  // serialized/kit lines need it: bulk and count overfills show on the gear
  // list. Datetimes come back with seconds, so compare to the minute.
  const { data: currentWindow } = await supabase
    .from("projects")
    .select("load_in_date, load_out_date")
    .eq("id", id)
    .single();
  const toMinute = (value: string | null | undefined) =>
    value ? value.slice(0, 16) : null;
  const nextIn =
    loadIn !== undefined ? loadIn : toMinute(currentWindow?.load_in_date);
  const nextOut =
    loadOut !== undefined ? loadOut : toMinute(currentWindow?.load_out_date);
  const windowChanged =
    currentWindow &&
    (toMinute(nextIn) !== toMinute(currentWindow.load_in_date) ||
      toMinute(nextOut) !== toMinute(currentWindow.load_out_date));
  if (windowChanged && (nextIn || nextOut)) {
    const clash = await serializedClashOnWindow(supabase, id, {
      load_in_date: nextIn,
      load_out_date: nextOut,
    });
    if (clash) return { field: "load_in_date", error: clash };
  }

  // Only fields the form actually posted are updated; a status-only change
  // must not wipe the venue details.
  const patch: Record<string, string | ProjectStatus | null> = {};
  if (status) patch.status = status;
  if (loadIn !== undefined) patch.load_in_date = loadIn;
  if (loadOut !== undefined) patch.load_out_date = loadOut;
  if (eventStart !== undefined) patch.event_start_date = eventStart;
  if (eventEnd !== undefined) patch.event_end_date = eventEnd;
  if (formData.has("client_id")) patch.client_id = text(formData, "client_id", 36);
  if (formData.has("venue_id")) patch.venue_id = text(formData, "venue_id", 36);
  if (formData.has("gmap_url")) patch.gmap_url = text(formData, "gmap_url", 500);
  if (formData.has("color")) {
    const picked = text(formData, "color", 7);
    patch.color = isProjectColor(picked) ? picked : null;
  }
  const fields = [
    ["event_name", 160],
    ["hall_name", 120],
    ["address", 240],
    ["city", 120],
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
    return {
      error:
        friendlyDbError(error) ??
        "Could not save the changes — check the values and try again.",
    };
  }

  revalidatePath(`/pm/projects/${id}`);
  revalidatePath("/pm");
  const savedName = text(formData, "event_name", 160);
  redirect(
    await areaPath(
      `/pm/projects/${id}?ok=${encodeURIComponent(
        savedName ? `Details saved · ${savedName}` : "Details saved",
      )}`,
    ),
  );
}

// Status-only change, straight from the detail header: a select cannot
// produce field errors, so it stays a plain redirecting action.
export async function setProjectStatus(formData: FormData) {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const id = text(formData, "id", 36);
  const status = formData.get("status")?.toString() as ProjectStatus | undefined;
  if (!id || !status) {
    redirect(await areaPath(`/pm/projects/${id ?? ""}`));
  }
  const allowed: ProjectStatus[] = [
    "draft",
    "confirmed",
    "prep",
    "on_site",
    "completed",
    "cancelled",
  ];
  if (!allowed.includes(status)) {
    redirect(await areaPath(`/pm/projects/${id}`));
  }

  const { error } = await supabase
    .from("projects")
    .update({ status })
    .eq("id", id);
  if (error) {
    logServerError("projects.setStatus", error);
    const message =
      error.message.includes("Cannot complete project") || error.message.includes("item(s) are still out")
        ? error.message
        : "Could not change the status.";
    redirect(
      await areaPath(`/pm/projects/${id}?error=${encodeURIComponent(message)}`),
    );
  }

  revalidatePath(`/pm/projects/${id}`);
  revalidatePath("/pm");
  redirect(
    await areaPath(
      `/pm/projects/${id}?ok=${encodeURIComponent(`Status: ${status}`)}`,
    ),
  );
}

// Mark a still-out checkout as missing so the project can complete.
// Only PMs assigned to the project and INV managers can do this.
export async function markCheckoutMissing(formData: FormData) {
  const supabase = await createServerClient();

  const checkoutId = text(formData, "checkout_id", 36);
  const projectId = text(formData, "project_id", 36);
  const notes = text(formData, "notes", 500);
  const back = projectId ? `/pm/projects/${projectId}` : "/pm";

  if (!checkoutId) {
    redirect(await areaPath(`${back}?error=${encodeURIComponent("Missing checkout ID.")}`));
  }

  const { error } = await supabase.rpc("mark_checkout_missing", {
    p_checkout: checkoutId,
    p_notes: notes ?? null,
  });

  if (error) {
    logServerError("projects.markCheckoutMissing", error);
    redirect(
      await areaPath(
        `${back}?error=${encodeURIComponent(error.message || "Could not mark item as missing.")}`,
      ),
    );
  }

  revalidatePath(back);
  redirect(await areaPath(`${back}?ok=${encodeURIComponent("Item marked as missing.")}`));
}

// Delete a project: soft, through the security-definer door — the row is
// stamped and disappears from every list, calendar and availability window.
// The typed job number and the gear-back check live inside the function.
export async function deleteProject(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const id = text(formData, "id", 36);
  const confirm = text(formData, "confirm", 40);
  if (!id) return { error: "Missing project id." };
  if (!confirm) return { field: "confirm", error: "Type the job number to confirm." };

  const { error } = await supabase.rpc("soft_delete_project", {
    p_project: id,
    p_confirm: confirm,
  });
  if (error) {
    logServerError("projects.delete", error);
    return { error: friendlyDbError(error) ?? error.message };
  }

  revalidatePath("/pm");
  revalidatePath("/pm/calendar");
  redirect(await areaPath(`/pm?ok=${encodeURIComponent(`Deleted ${confirm}`)}`));
}

export async function assignTech(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const projectId = text(formData, "project_id", 36);
  const userId = text(formData, "user_id", 36);
  if (!projectId || !userId) return { error: "Missing project or technician." };

  const { data: project } = await supabase
    .from("projects")
    .select("status")
    .eq("id", projectId)
    .single();
  if (!project) return { error: "That project was not found." };
  if (project.status === "completed" || project.status === "cancelled") {
    return { error: "That project is completed or cancelled." };
  }

  const { data: tech } = await supabase
    .from("profiles")
    .select("id, role, full_name")
    .eq("id", userId)
    .single();
  if (!tech || tech.role !== "TECH") return { error: "Pick a technician account." };

  const { error } = await supabase
    .from("project_assignments")
    .insert({ project_id: projectId, user_id: userId });
  if (error) {
    logServerError("assignments.create", error);
    return {
      error:
        error.code === "23505"
          ? "That technician is already on the crew."
          : "Could not assign that technician.",
    };
  }

  revalidatePath(`/pm/projects/${projectId}`);
  return { receipt: tech.full_name ?? "Technician" };
}

export async function removeTech(formData: FormData): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const projectId = text(formData, "project_id", 36);
  const userId = text(formData, "user_id", 36);
  if (!projectId || !userId) return { error: "Missing project or technician." };

  const { data: project } = await supabase
    .from("projects")
    .select("status")
    .eq("id", projectId)
    .single();
  if (!project) return { error: "That project was not found." };
  if (project.status === "completed" || project.status === "cancelled") {
    return { error: "That project is completed or cancelled." };
  }

  const { data: member } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", userId)
    .maybeSingle();

  const { error } = await supabase
    .from("project_assignments")
    .delete()
    .eq("project_id", projectId)
    .eq("user_id", userId);

  if (error) {
    logServerError("assignments.remove", error);
    return { error: "Could not remove that technician." };
  }

  revalidatePath(`/pm/projects/${projectId}`);
  return { receipt: member?.full_name ?? "Technician" };
}

type ClashingProject = {
  id: string;
  job_id: string;
  status: ProjectStatus;
  load_in_date: string | null;
  load_out_date: string | null;
};

const active = (project: { status: ProjectStatus }) =>
  project.status !== "completed" && project.status !== "cancelled";

// What other still-active projects with overlapping windows already
// committed of one asset or model. Shared by add and edit.
async function committedOnWindowFor(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  projectId: string,
  loadIn: string | null,
  loadOut: string | null,
  column: "asset" | "model",
  id: string,
) {
  const { data: rows } = await fetchAllRows<{
    quantity: number;
    projects: ClashingProject | null;
  }>((from, to) => {
    const query = supabase
      .from("project_items")
      .select("quantity, projects(id, job_id, status, load_in_date, load_out_date)")
      .neq("project_id", projectId)
      .eq("subrent", false);
    return (column === "asset"
      ? query.eq("asset_id", id)
      : query.eq("model_id", id)
    )
      .order("id")
      .range(from, to);
  });
  return rows.filter(
    (row: { projects: ClashingProject | null; quantity: number }) =>
      row.projects &&
      active(row.projects) &&
      windowsOverlap(
        loadIn,
        loadOut,
        row.projects.load_in_date,
        row.projects.load_out_date,
      ),
  );
}

// Anything currently checked out on this project: a scanned asset/unit, or a
// confirmed count for a model. The plan must not change under gear that is
// already physically out.
async function hasOpenCheckout(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  projectId: string,
  line: { asset_id: string | null; model_id: string | null },
): Promise<boolean> {
  const { data } = await supabase
    .from("checkouts")
    .select("asset_id, model_id, numbered_units(model_id)")
    .eq("project_id", projectId)
    .is("checked_in_at", null);
  return ((data ?? []) as unknown as {
    asset_id: string | null;
    model_id: string | null;
    numbered_units: { model_id: string | null } | null;
  }[]).some((row) =>
    line.asset_id
      ? row.asset_id === line.asset_id
      : row.model_id === line.model_id ||
        row.numbered_units?.model_id === line.model_id,
  );
}

// A serialized item or kit can only be in one place. Moving a project's load
// window can put one on two jobs at once, and an exclusive item has no "short"
// badge to warn about it, so re-check those lines when dates change. Bulk and
// model overfills already show on the gear list.
async function serializedClashOnWindow(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  projectId: string,
  window: { load_in_date: string | null; load_out_date: string | null },
): Promise<string | null> {
  const { data: own } = await supabase
    .from("project_items")
    .select("asset_id")
    .eq("project_id", projectId)
    .eq("subrent", false)
    .not("asset_id", "is", null);
  const ids = (own ?? [])
    .map((row) => row.asset_id)
    .filter(Boolean) as string[];
  if (ids.length === 0) return null;

  const [{ data: chosen }, { data: allAssets }] = await Promise.all([
    supabase.from("assets").select("id, kind").in("id", ids),
    supabase.from("assets").select("id, parent_kit_id"),
  ]);
  const families = new Map(
    (chosen ?? [])
      .filter((asset) => asset.kind !== "bulk")
      .map((asset) => [
        asset.id,
        kitFamily(asset.id, allAssets ?? []),
      ]),
  );
  if (families.size === 0) return null;

  // Keep each query URL short; a big show can hold hundreds of exclusive ids.
  const familyIds = [...new Set([...families.values()].flatMap((set) => [...set]))];
  const clashes: {
    asset_id: string;
    projects: ClashingProject | null;
  }[] = [];
  for (let i = 0; i < familyIds.length; i += 100) {
    const { data } = await supabase
      .from("project_items")
      .select("asset_id, projects(job_id, status, load_in_date, load_out_date)")
      .in("asset_id", familyIds.slice(i, i + 100))
      .neq("project_id", projectId);
    clashes.push(...((data ?? []) as unknown as typeof clashes));
  }

  for (const family of families.values()) {
    const hit = clashes.find(
      (row) =>
        row.projects &&
        family.has(row.asset_id) &&
        active(row.projects) &&
        windowsOverlap(
          window.load_in_date,
          window.load_out_date,
          row.projects.load_in_date,
          row.projects.load_out_date,
        ),
    );
    if (hit?.projects) {
      return `Already on ${hit.projects.job_id} (${formatDate(hit.projects.load_in_date) ?? "?"} → ${formatDate(hit.projects.load_out_date) ?? "?"}).`;
    }
  }
  return null;
}

// One asset's kit family (itself, ancestors, descendants) with a few narrow
// queries — pulling the whole assets table on every add was the slow part.
async function loadKitFamily(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  assetId: string,
): Promise<Set<string>> {
  const ids = new Set<string>([assetId]);
  let current: string | null = assetId;
  for (let depth = 0; depth < 20 && current; depth++) {
    const parentRes = (await supabase
      .from("assets")
      .select("parent_kit_id")
      .eq("id", current)
      .maybeSingle()) as { data: { parent_kit_id: string | null } | null };
    const parent: string | null = parentRes.data?.parent_kit_id ?? null;
    if (!parent || ids.has(parent)) break;
    ids.add(parent);
    current = parent;
  }
  let level: string[] = [assetId];
  while (level.length > 0) {
    const kidsRes = (await supabase
      .from("assets")
      .select("id")
      .in("parent_kit_id", level)) as { data: { id: string }[] | null };
    const next: string[] = (kidsRes.data ?? [])
      .map((row) => row.id)
      .filter((id) => !ids.has(id));
    for (const id of next) ids.add(id);
    level = next;
  }
  return ids;
}

// One line = one asset (serialized, kit, bulk with a count) or one model
// count (numbered units, or subrented bulk). Own lines must fit the window;
// subrent lines bypass every availability rule.
// A project line has no link to its sub-rent_inventory row, so sum on the
// only stable key: model + supplier.
async function subrentRentedIn(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  modelId: string,
  supplierId: string,
) {
  let query = supabase
    .from("subrent_inventory")
    .select("quantity")
    .eq("model_id", modelId)
    .eq("status", "active")
    .is("deleted_at", null);
  query = supplierId
    ? query.eq("supplier_id", supplierId)
    : query.is("supplier_id", null);
  const { data } = await query;
  return (data ?? []).reduce((sum, row) => sum + (row.quantity ?? 0), 0);
}

async function subrentCommitted(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  projectId: string,
  modelId: string,
  supplierId: string,
  exceptId?: string,
) {
  let query = supabase
    .from("project_items")
    .select("quantity")
    .eq("project_id", projectId)
    .eq("subrent", true)
    .eq("model_id", modelId);
  query = supplierId
    ? query.eq("supplier_id", supplierId)
    : query.is("supplier_id", null);
  if (exceptId) query = query.neq("id", exceptId);
  const { data } = await query;
  return (data ?? []).reduce((sum, row) => sum + row.quantity, 0);
}

export async function addProjectLine(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const projectId = text(formData, "project_id", 36);
  const assetId = text(formData, "asset_id", 36);
  let modelId = text(formData, "model_id", 36);
  const quantity = Number(formData.get("quantity") ?? 1);
  const subrent = formData.get("subrent") === "on";
  const notes = text(formData, "notes", 200);
  let supplierId = text(formData, "supplier_id", 36);
  const serializedModelId = text(formData, "serialized_model_id", 36);

  // A sub-rented line is picked from the sub-rent inventory by its row id;
  // the model and supplier come from that row so the two can never drift.
  const subrentItemId = text(formData, "subrent_item_id", 36);
  if (subrent && subrentItemId) {
    const { data: subrentItem } = await supabase
      .from("subrent_inventory")
      .select("model_id, supplier_id")
      .eq("id", subrentItemId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!subrentItem) return { error: "That sub-rented item was not found." };
    modelId = subrentItem.model_id;
    supplierId = subrentItem.supplier_id;
  }

  if (!projectId) return { error: "Missing project." };
  const picked = [assetId, modelId, serializedModelId].filter(Boolean).length;
  if (picked !== 1) {
    return { error: "Pick exactly one asset, model, or serialized model." };
  }
  const lineIssue = firstIssue(
    lineFormSchema.safeParse({
      quantity,
      notes: formData.get("notes")?.toString() ?? "",
    }),
  );
  if (lineIssue) return { error: lineIssue.error };

  // Never promise more sub-rented gear than was actually rented in. Count
  // every line already on this project, so adding the same item twice cannot
  // exceed the rented amount.
  if (subrent && modelId) {
    const rentedIn = await subrentRentedIn(
      supabase,
      modelId,
      supplierId ?? "",
    );
    const committed = await subrentCommitted(
      supabase,
      projectId,
      modelId,
      supplierId ?? "",
    );
    const limit = subrentLimitError(quantity, rentedIn - committed);
    if (limit) return { error: limit };
  }

  const { data: project } = await supabase
    .from("projects")
    .select("id, status, load_in_date, load_out_date")
    .eq("id", projectId)
    .single();
  if (!project) return { error: "That project was not found." };
  if (!active(project)) {
    return { error: "That project is completed or cancelled." };
  }

  // "Add N of a serialized model": resolve free units and insert them as
  // individual lines. Each unit keeps the same rules as a single add (status,
  // clash, duplicates), but in one batch — recursing per unit meant ~250
  // sequential round trips for 30 units. shortcut: resolve and insert are
  // separate statements, so two PMs grabbing the last few units at once could
  // both pass — the same known race as a single add, widened by N.
  if (serializedModelId) {
    // Cap the batch like addProjectLines: a group add never needs more than a
    // hundred, and an uncapped loop is a timeout at an auth boundary.
    const wanted = Math.min(quantity, 100);
    const [{ data: rawRows }, { data: mineRows }] = await Promise.all([
      supabase
        .from("assets")
        .select("id, asset_tag")
        .eq("model_id", serializedModelId)
        .eq("kind", "serialized")
        .is("parent_kit_id", null)
        .eq("status", "available")
        .order("asset_tag", { ascending: true })
        .order("id", { ascending: true })
        .limit(1000),
      supabase
        .from("project_items")
        .select("asset_id")
        .eq("project_id", projectId)
        .eq("subrent", false)
        .not("asset_id", "is", null),
    ]);
    const raw = (rawRows ?? []) as { id: string; asset_tag: string | null }[];
    const alreadyOnProject = new Set(
      ((mineRows ?? []) as { asset_id: string | null }[])
        .map((row) => row.asset_id)
        .filter(Boolean) as string[],
    );
    const candidates = raw.filter((asset) => !alreadyOnProject.has(asset.id));
    if (candidates.length === 0) {
      return { error: "No available units of that model." };
    }

    // Clash check on the same overlapping-job rule as one serialized asset;
    // a top-level serialized asset has no kit children, so its family is itself.
    const eligible: typeof candidates = [];
    let firstClash: string | null = null;
    for (
      let i = 0;
      i < candidates.length && eligible.length < wanted;
      i += 150
    ) {
      const slice = candidates.slice(i, i + 150);
      const { data: clashRows } = await supabase
        .from("project_items")
        .select(
          "asset_id, projects(job_id, status, load_in_date, load_out_date)",
        )
        .in(
          "asset_id",
          slice.map((asset) => asset.id),
        )
        .neq("project_id", projectId);
      const clashHere = new Map<string, string>();
      for (const row of (clashRows ?? []) as unknown as {
        asset_id: string | null;
        projects: (ClashingProject & { job_id: string }) | null;
      }[]) {
        if (
          !row.asset_id ||
          clashHere.has(row.asset_id) ||
          !row.projects ||
          !active(row.projects) ||
          !windowsOverlap(
            project.load_in_date,
            project.load_out_date,
            row.projects.load_in_date,
            row.projects.load_out_date,
          )
        ) {
          continue;
        }
        clashHere.set(
          row.asset_id,
          `Already on ${row.projects.job_id} (${formatDate(row.projects.load_in_date) ?? "?"} → ${formatDate(row.projects.load_out_date) ?? "?"}).`,
        );
      }
      for (const asset of slice) {
        if (eligible.length >= wanted) break;
        const clash = clashHere.get(asset.id);
        if (clash) {
          firstClash ??= clash;
          continue;
        }
        eligible.push(asset);
      }
    }

    if (eligible.length === 0) {
      return {
        error: firstClash ?? "No available units of that model.",
      };
    }

    const { error } = await supabase.from("project_items").insert(
      eligible.map((asset) => ({
        project_id: projectId,
        asset_id: asset.id,
        quantity: 1,
        subrent: false,
        notes,
      })),
    );
    if (error) {
      logServerError("projectItems.create", error);
      return { error: friendlyDbError(error) ?? "Could not add that model." };
    }

    const added = eligible.length;
    const firstTag = eligible[0].asset_tag;
    const lastTag = eligible[added - 1].asset_tag;
    const range =
      firstTag && lastTag ? ` · ${firstTag} … ${lastTag}` : "";
    const firstError =
      added < wanted
        ? (firstClash ??
          (raw.length > candidates.length
            ? "Some units are already on this project."
            : null))
        : null;
    revalidatePath(`/pm/projects/${projectId}`);
    return {
      receipt: `${added} gear item${added === 1 ? "" : "s"} added${range}`,
      error: serializedPartialError(added, wanted, firstError),
    };
  }

  // Duplicates: an asset appears once and a model carries one own line. A
  // sub-rented item merges into its existing line instead (below).
  if (assetId) {
    const { data: dup } = await supabase
      .from("project_items")
      .select("id")
      .eq("project_id", projectId)
      .eq("asset_id", assetId)
      .maybeSingle();
    if (dup) return { error: "This asset is already on the gear list." };
  } else if (!subrent) {
    const { data: dup } = await supabase
      .from("project_items")
      .select("id")
      .eq("project_id", projectId)
      .eq("model_id", modelId!)
      .eq("subrent", false)
      .maybeSingle();
    if (dup) return { error: "This model already has an own line." };
  }

  // What overlapping, still-active projects already committed of one asset
  // or model — the shared base of the bulk and unit availability rules.
  // shortcut: the check and the insert are separate statements, so two PMs
  // saving the last item at the same instant can both pass. Upgrade to a
  // security-definer RPC with a per-asset advisory lock if that ever happens.
  const committedOnWindow = (column: "asset" | "model", id: string) =>
    committedOnWindowFor(
      supabase,
      projectId,
      project.load_in_date,
      project.load_out_date,
      column,
      id,
    );

  let addedAssetLabel: string | null = null;
  if (assetId && !subrent) {
    const { data: asset } = await supabase
      .from("assets")
      .select(
        "id, parent_kit_id, kind, quantity, status, name, asset_tag, models(name)",
      )
      .eq("id", assetId)
      .single();
    if (!asset) return { error: "That asset was not found." };
    addedAssetLabel =
      [asset.asset_tag, asset.name ?? asset.models?.name]
        .filter(Boolean)
        .join(" · ") || null;
    if (
      asset.status === "in_repair" ||
      asset.status === "missing" ||
      asset.status === "retired"
    ) {
      return {
        error: `That asset is ${asset.status.replace("_", " ")} and cannot be booked.`,
      };
    }

    if (asset.kind === "serialized" || asset.kind === "kit") {
      // The clash check sees through the whole kit tree both ways: booking a
      // kit checks every nested child, and booking a child checks every
      // ancestor kit, however deep the nesting goes.
      const clashIds = await loadKitFamily(supabase, asset.id);

      const { data: clashes } = await supabase
        .from("project_items")
        .select("projects(id, job_id, status, load_in_date, load_out_date)")
        .in("asset_id", [...clashIds])
        .neq("project_id", projectId);
      const hit = (clashes ?? []).find(
        (row: { projects: ClashingProject | null }) =>
          row.projects &&
          active(row.projects) &&
          windowsOverlap(
            project.load_in_date,
            project.load_out_date,
            row.projects.load_in_date,
            row.projects.load_out_date,
          ),
      );
      if (hit?.projects) {
        return {
          error: `Already on ${hit.projects.job_id} (${formatDate(hit.projects.load_in_date) ?? "?"} → ${formatDate(hit.projects.load_out_date) ?? "?"}).`,
        };
      }
    } else {
      // Bulk: own quantity minus what overlapping jobs already took.
      const rows = await committedOnWindow("asset", assetId);
      const committed = rows.reduce((sum, row) => sum + row.quantity, 0);
      if ((asset.quantity ?? 0) - committed < quantity) {
        return {
          error: `Only ${Math.max(0, (asset.quantity ?? 0) - committed)} in stock on these dates — put the rest in the sub-rented section below.`,
        };
      }
    }
  }

  if (modelId && !subrent) {
    // Numbered units: bookable count minus overlapping commitments. Units in
    // repair, missing or retired never count; checked-out ones may return in
    // time for a later window.
    const { count: own } = await supabase
      .from("numbered_units")
      .select("id", { head: true, count: "exact" })
      .eq("model_id", modelId)
      .in("status", ["available", "checked_out"])
      .is("deleted_at", null);
    const rows = await committedOnWindow("model", modelId);
    const committed = rows.reduce((sum, row) => sum + row.quantity, 0);
    if ((own ?? 0) - committed < quantity) {
      return {
        error: `Only ${Math.max(0, (own ?? 0) - committed)} free on these dates — put the rest in the sub-rented section below.`,
      };
    }
  }

  // Adding the same sub-rented item again grows its existing line rather than
  // creating a second one, so the list reads "2 x transmitter", not two rows.
  let mergeInto: { id: string; quantity: number; notes: string | null } | null =
    null;
  if (subrent && modelId) {
    let query = supabase
      .from("project_items")
      .select("id, quantity, notes")
      .eq("project_id", projectId)
      .eq("subrent", true)
      .eq("model_id", modelId);
    query = supplierId
      ? query.eq("supplier_id", supplierId)
      : query.is("supplier_id", null);
    const { data } = await query.order("created_at").limit(1);
    mergeInto = data?.[0] ?? null;
  }

  const { error } = mergeInto
    ? await supabase
        .from("project_items")
        .update({
          quantity: mergeInto.quantity + quantity,
          notes: [mergeInto.notes, notes].filter(Boolean).join(" · ").slice(0, 200),
        })
        .eq("id", mergeInto.id)
    : await supabase.from("project_items").insert({
        project_id: projectId,
        asset_id: assetId ?? null,
        model_id: modelId ?? null,
        supplier_id: subrent ? supplierId : null,
        quantity,
        subrent,
        notes,
      });
  if (error) {
    logServerError("projectItems.create", error);
    return { error: friendlyDbError(error) ?? "Could not add that line." };
  }

  let item = addedAssetLabel ?? "Gear item";
  if (!addedAssetLabel && modelId) {
    const { data: model } = await supabase
      .from("models")
      .select("name, make")
      .eq("id", modelId)
      .single();
    item = [model?.make, model?.name].filter(Boolean).join(" ") || item;
  }

  revalidatePath(`/pm/projects/${projectId}`);
  return { receipt: item };
}

// Bulk add: tick rows in the Add gear table. Each row goes through the same
// addProjectLine rules (availability, clashes, duplicates) one at a time so
// the two paths can never disagree.
export async function addProjectLines(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const projectId = text(formData, "project_id", 36);
  let items: {
    asset_id?: string;
    model_id?: string;
    serialized_model_id?: string;
    quantity?: number;
  }[] = [];
  try {
    items = JSON.parse(formData.get("items")?.toString() ?? "[]");
  } catch {
    items = [];
  }
  if (!projectId || !Array.isArray(items) || items.length === 0) {
    return { error: "Select at least one gear item." };
  }
  let added = 0;
  let firstError: string | null = null;
  for (const item of items.slice(0, 100)) {
    const fd = new FormData();
    fd.set("project_id", projectId);
    const qty = Number(item.quantity);
    fd.set("quantity", String(Number.isFinite(qty) && qty >= 1 ? Math.floor(qty) : 1));
    if (item.asset_id) fd.set("asset_id", String(item.asset_id));
    else if (item.model_id) fd.set("model_id", String(item.model_id));
    else if (item.serialized_model_id)
      fd.set("serialized_model_id", String(item.serialized_model_id));
    else continue;
    const result = await addProjectLine(undefined, fd);
    // A serialized group can add some units and still report a partial error;
    // its receipt means units did land, so count it as added, not failed.
    if (result?.receipt) added++;
    if (result?.error) firstError ??= result.error;
  }
  if (added === 0) {
    return { error: firstError ?? "Could not add that gear." };
  }
  revalidatePath(`/pm/projects/${projectId}`);
  return {
    receipt: added === 1 ? "Gear added" : `${added} gear items added`,
    error:
      firstError && added < items.length
        ? `${added} of ${items.length} added — ${firstError}`
        : undefined,
  };
}

// Edit an existing gear line: quantity and notes. Serialized items and
// kits stay at one; own count lines must still fit the window.
export async function updateProjectLine(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const id = text(formData, "id", 36);
  const projectId = text(formData, "project_id", 36);
  if (!id || !projectId) return { error: "Missing gear line." };

  const quantity = Number(formData.get("quantity") ?? 1);
  const lineIssue = firstIssue(
    lineFormSchema.safeParse({
      quantity,
      notes: formData.get("notes")?.toString() ?? "",
    }),
  );
  if (lineIssue) {
    return { field: lineIssue.field || "quantity", error: lineIssue.error };
  }

  const { data: line } = await supabase
    .from("project_items")
    .select("id, asset_id, model_id, supplier_id, subrent, quantity")
    .eq("id", id)
    .eq("project_id", projectId)
    .maybeSingle();
  if (!line) return { error: "That line is not on this project." };

  const { data: project } = await supabase
    .from("projects")
    .select("id, status, load_in_date, load_out_date")
    .eq("id", projectId)
    .single();
  if (!project || !active(project)) {
    return { error: "That project is completed or cancelled." };
  }

  if (
    quantity !== line.quantity &&
    (await hasOpenCheckout(supabase, projectId, line))
  ) {
    return {
      field: "quantity",
      error: "Check the gear back in before changing the quantity.",
    };
  }

  const notes = text(formData, "notes", 200);

  // A sub-rented line cannot be raised past what is rented in. The row has
  // no link to its inventory item, so match on model + supplier.
  // shortcut: model + supplier is not unique; add subrent_item_id to
  // project_items if two rentals can share both.
  if (line.subrent && line.model_id && quantity !== line.quantity) {
    const rentedIn = await subrentRentedIn(
      supabase,
      line.model_id,
      line.supplier_id ?? "",
    );
    const committed = await subrentCommitted(
      supabase,
      projectId,
      line.model_id,
      line.supplier_id ?? "",
      line.id,
    );
    const limit = subrentLimitError(quantity, rentedIn - committed);
    if (limit) return { field: "quantity", error: limit };
  }

  if (line.asset_id && !line.subrent) {
    const { data: asset } = await supabase
      .from("assets")
      .select("kind, quantity")
      .eq("id", line.asset_id)
      .single();
    if (!asset) return { error: "That asset was not found." };

    if (asset.kind === "serialized" || asset.kind === "kit") {
      if (quantity !== 1) {
        return { field: "quantity", error: "Kits and individual items are one line each." };
      }
    } else if (quantity !== line.quantity) {
      const rows = await committedOnWindowFor(
        supabase,
        projectId,
        project.load_in_date,
        project.load_out_date,
        "asset",
        line.asset_id,
      );
      // Only other projects count: this line's own quantity is the ask.
      const others = rows.reduce((sum, row) => sum + row.quantity, 0);
      if ((asset.quantity ?? 0) - others < quantity) {
        return {
          field: "quantity",
          error: `Only ${Math.max(0, (asset.quantity ?? 0) - others)} in stock on these dates — put the rest in sub-rent.`,
        };
      }
    }
  }

  if (line.model_id && !line.subrent && quantity !== line.quantity) {
    const { count: own } = await supabase
      .from("numbered_units")
      .select("id", { head: true, count: "exact" })
      .eq("model_id", line.model_id)
      .in("status", ["available", "checked_out"])
      .is("deleted_at", null);
    const rows = await committedOnWindowFor(
      supabase,
      projectId,
      project.load_in_date,
      project.load_out_date,
      "model",
      line.model_id,
    );
    const others = rows.reduce((sum, row) => sum + row.quantity, 0);
    if ((own ?? 0) - others - quantity < 0) {
      return {
        field: "quantity",
        error: `Only ${Math.max(0, (own ?? 0) - others)} free on these dates — put the rest in sub-rent.`,
      };
    }
  }

  const { error } = await supabase
    .from("project_items")
    .update({ quantity, notes })
    .eq("id", id)
    .eq("project_id", projectId);
  if (error) {
    logServerError("projectItems.update", error);
    return { error: friendlyDbError(error) ?? "Could not save the line." };
  }

  revalidatePath(`/pm/projects/${projectId}`);
  return {};
}

export async function removeProjectLine(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const id = text(formData, "id", 36);
  const projectId = text(formData, "project_id", 36);
  if (!id || !projectId) return { error: "Missing gear line." };

  const { data: line } = await supabase
    .from("project_items")
    .select(
      "asset_id, model_id, assets(name, asset_tag, models(name)), models(name, make)",
    )
    .eq("id", id)
    .eq("project_id", projectId)
    .maybeSingle();

  const { data: project } = await supabase
    .from("projects")
    .select("status")
    .eq("id", projectId)
    .single();
  if (project && !active(project)) {
    return { error: "That project is completed or cancelled." };
  }
  if (
    line &&
    (await hasOpenCheckout(supabase, projectId, {
      asset_id: line.asset_id,
      model_id: line.model_id,
    }))
  ) {
    return { error: "Check the gear back in before removing this line." };
  }

  const asset = line?.assets;
  const model = line?.models;
  const item =
    [asset?.asset_tag, asset?.name ?? asset?.models?.name]
      .filter(Boolean)
      .join(" · ") ||
    [model?.make, model?.name].filter(Boolean).join(" ") ||
    "Gear item";

  const { error } = await supabase
    .from("project_items")
    .delete()
    .eq("id", id)
    .eq("project_id", projectId);

  if (error) {
    logServerError("projectItems.remove", error);
    return { error: friendlyDbError(error) ?? "Could not remove that line." };
  }

  revalidatePath(`/pm/projects/${projectId}`);
  return { receipt: item };
}

// Remove a collapsed serialized group: every line in it, guarded like a single
// remove so gear already out cannot vanish from the plan.
export async function removeSerializedGroup(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const projectId = text(formData, "project_id", 36);
  let ids: string[] = [];
  try {
    const parsed: unknown = JSON.parse(formData.get("ids")?.toString() ?? "[]");
    if (Array.isArray(parsed)) ids = parsed.map((v) => String(v));
  } catch {
    ids = [];
  }
  if (!projectId) return { error: "Missing project." };
  if (ids.length === 0) return { error: "Select a group to remove." };

  const { data: project } = await supabase
    .from("projects")
    .select("status")
    .eq("id", projectId)
    .single();
  if (!project || !active(project)) {
    return { error: "That project is completed or cancelled." };
  }

  const { data: rows } = await supabase
    .from("project_items")
    .select("id, asset_id, assets(kind)")
    .eq("project_id", projectId)
    .in("id", ids);
  const lines = ((rows ?? []) as {
    id: string;
    asset_id: string | null;
    assets: { kind: string } | null;
  }[]);
  // A group remove only ever covers serialized asset lines: they are the only
  // lines that fold into a group, and their open-checkout guard keys on
  // asset_id. Reject anything else so a count line cannot be deleted while its
  // units are still out.
  if (
    lines.length !== ids.length ||
    lines.some((l) => !l.asset_id || l.assets?.kind !== "serialized")
  ) {
    return { error: "That group has lines that cannot be removed together." };
  }
  const assetIds = lines.map((l) => l.asset_id as string);

  if (assetIds.length > 0) {
    const { data: open } = await supabase
      .from("checkouts")
      .select("id")
      .eq("project_id", projectId)
      .is("checked_in_at", null)
      .in("asset_id", assetIds)
      .limit(1);
    if ((open ?? []).length > 0) {
      return { error: "Check the gear back in before removing." };
    }
  }

  const { error } = await supabase
    .from("project_items")
    .delete()
    .eq("project_id", projectId)
    .in("id", ids);
  if (error) {
    logServerError("projectItems.removeGroup", error);
    return { error: friendlyDbError(error) ?? "Could not remove that group." };
  }

  revalidatePath(`/pm/projects/${projectId}`);
  return { receipt: `${ids.length} gear item${ids.length === 1 ? "" : "s"} removed` };
}

export async function createClient(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const clientValues = {
    name: formData.get("name")?.toString() ?? "",
    email: formData.get("email")?.toString() ?? "",
    website: formData.get("website")?.toString() ?? "",
    notes: formData.get("notes")?.toString() ?? "",
  };
  const clientIssue = firstIssue(clientFormSchema.safeParse(clientValues));
  if (clientIssue) return { field: clientIssue.field, error: clientIssue.error };
  const contacts = parseContacts(formData.get("contacts"));
  if (!contacts.ok) return { error: contacts.error };

  const { error } = await supabase.from("clients").insert({
    name: text(formData, "name", 120),
    contacts: contacts.contacts,
    website: text(formData, "website", 240),
    email: text(formData, "email", 160),
    notes: text(formData, "notes", 500),
  });
  if (error) {
    logServerError("clients.create", error);
    return {
      error: friendlyDbError(error) ?? "Could not save the client.",
    };
  }

  revalidatePath("/pm/clients");
  revalidatePath("/pm/new");
  return {};
}

export async function updateClient(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const id = text(formData, "id", 36);
  if (!id) return { error: "Missing client id." };

  const clientValues = {
    name: formData.get("name")?.toString() ?? "",
    email: formData.get("email")?.toString() ?? "",
    website: formData.get("website")?.toString() ?? "",
    notes: formData.get("notes")?.toString() ?? "",
  };
  const clientIssue = firstIssue(clientFormSchema.safeParse(clientValues));
  if (clientIssue) return { field: clientIssue.field, error: clientIssue.error };
  const contacts = parseContacts(formData.get("contacts"));
  if (!contacts.ok) return { error: contacts.error };

  const { error } = await supabase
    .from("clients")
    .update({
      name: text(formData, "name", 120),
      contacts: contacts.contacts,
      website: text(formData, "website", 240),
      email: text(formData, "email", 160),
      notes: text(formData, "notes", 500),
    })
    .eq("id", id);

  if (error) {
    logServerError("clients.update", error);
    return {
      error: friendlyDbError(error) ?? "Could not save the changes.",
    };
  }

  revalidatePath("/pm/clients");
  revalidatePath("/pm/new");
  return {};
}

// Deleting a client only unlinks projects (set null); the Log keeps the record.
export async function removeClient(formData: FormData) {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const id = formData.get("id")?.toString().trim();
  if (!id) {
    redirect(await areaPath(`/pm/clients?error=${encodeURIComponent("Missing client id.")}`));
  }

  const { data: existing } = await supabase
    .from("clients")
    .select("name")
    .eq("id", id)
    .single();
  const name = existing?.name ?? "client";

  const { error } = await supabase.from("clients").delete().eq("id", id);
  if (error) {
    logServerError("clients.remove", error);
    redirect(
      await areaPath(
        `/pm/clients?error=${encodeURIComponent(
          friendlyDbError(error) ?? "Could not remove the client.",
        )}`,
      ),
    );
  }

  revalidatePath("/pm/clients");
  revalidatePath("/pm/new");
  redirect(
    await areaPath(
      `/pm/clients?ok=${encodeURIComponent(`Client removed · ${name}`)}`,
    ),
  );
}

// Bulk delete from the tick-selection toolbar; same pattern as models.
export async function removeClients(
  formData: FormData,
): Promise<{ error?: string; receipt?: string }> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const ids = (formData.get("ids")?.toString() ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (ids.length === 0) return { error: "Select at least one client." };

  const { error } = await supabase.from("clients").delete().in("id", ids);
  if (error) {
    logServerError("clients.removeMany", error);
    return {
      error: friendlyDbError(error) ?? "Could not remove the selected clients.",
    };
  }

  revalidatePath("/pm/clients");
  revalidatePath("/pm/new");
  return { receipt: `${ids.length} client${ids.length === 1 ? "" : "s"}` };
}

export async function createVenue(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const venueIssue = firstIssue(
    venueFormSchema.safeParse({
      name: formData.get("name")?.toString() ?? "",
      address: formData.get("address")?.toString() ?? "",
      gmap_url: formData.get("gmap_url")?.toString() ?? "",
      contact: formData.get("contact")?.toString() ?? "",
      phone: formData.get("phone")?.toString() ?? "",
      notes: formData.get("notes")?.toString() ?? "",
    }),
  );
  if (venueIssue) return { field: venueIssue.field, error: venueIssue.error };

  const { error } = await supabase.from("venues").insert({
    name: text(formData, "name", 120),
    address: text(formData, "address", 240),
    gmap_url: text(formData, "gmap_url", 500),
    passes_required: formData.get("passes_required") === "on",
    ppe_required: formData.get("ppe_required") === "on",
    contact: text(formData, "contact", 120),
    phone: text(formData, "phone", 60),
    notes: text(formData, "notes", 500),
  });
  if (error) {
    logServerError("venues.create", error);
    return {
      error: friendlyDbError(error) ?? "Could not save the venue.",
    };
  }

  revalidatePath("/pm/utils");
  revalidatePath("/pm/new");
  return {};
}

export async function removeVenue(formData: FormData) {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const id = text(formData, "id", 36);
  if (!id) return fail("Missing venue id.", "/pm/utils");

  const { data: existing } = await supabase
    .from("venues")
    .select("name")
    .eq("id", id)
    .single();
  const venueName = existing?.name ?? "venue";

  const { error } = await supabase.from("venues").delete().eq("id", id);
  if (error) {
    logServerError("venues.remove", error);
    return fail(
      error.code === "23503"
        ? "That venue is used by a project."
        : "Could not remove the venue.",
      "/pm/utils",
    );
  }

  revalidatePath("/pm/utils");
  redirect(
    await areaPath(
      `/pm/utils?ok=${encodeURIComponent(`Venue removed · ${venueName}`)}`,
    ),
  );
}

// Edit a project type from its modal in Utils.
export async function updateProjectType(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const id = text(formData, "id", 36);
  if (!id) return { error: "Missing type id." };

  const typeIssue = firstIssue(
    projectTypeFormSchema.safeParse({
      name: formData.get("name")?.toString() ?? "",
      code: formData.get("code")?.toString() ?? "",
      description: formData.get("description")?.toString() ?? "",
    }),
  );
  if (typeIssue) return { field: typeIssue.field, error: typeIssue.error };

  const { error } = await supabase
    .from("project_types")
    .update({
      name: text(formData, "name", 80),
      code: text(formData, "code", 12)?.toUpperCase() ?? null,
      description: text(formData, "description", 500),
    })
    .eq("id", id);

  if (error) {
    logServerError("projectTypes.update", error);
    return {
      error:
        error.code === "23505"
          ? "That type code is already used."
          : friendlyDbError(error) ?? "Could not save the changes.",
    };
  }

  revalidatePath("/pm/utils");
  revalidatePath("/pm/new");
  return {};
}

// Edit a venue from its modal in Utils.
export async function updateVenue(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const id = text(formData, "id", 36);
  if (!id) return { error: "Missing venue id." };

  const venueIssue = firstIssue(
    venueFormSchema.safeParse({
      name: formData.get("name")?.toString() ?? "",
      address: formData.get("address")?.toString() ?? "",
      gmap_url: formData.get("gmap_url")?.toString() ?? "",
      contact: formData.get("contact")?.toString() ?? "",
      phone: formData.get("phone")?.toString() ?? "",
      notes: formData.get("notes")?.toString() ?? "",
    }),
  );
  if (venueIssue) return { field: venueIssue.field, error: venueIssue.error };

  const { error } = await supabase
    .from("venues")
    .update({
      name: text(formData, "name", 120),
      address: text(formData, "address", 240),
      gmap_url: text(formData, "gmap_url", 500),
      passes_required: formData.get("passes_required") === "on",
      ppe_required: formData.get("ppe_required") === "on",
      contact: text(formData, "contact", 120),
      phone: text(formData, "phone", 60),
      notes: text(formData, "notes", 500),
    })
    .eq("id", id);

  if (error) {
    logServerError("venues.update", error);
    return { error: friendlyDbError(error) ?? "Could not save the changes." };
  }

  revalidatePath("/pm/utils");
  revalidatePath("/pm/new");
  return {};
}

export async function removeProjectType(formData: FormData) {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const id = text(formData, "id", 36);
  if (!id) return fail("Missing type id.", "/pm/utils");

  const { data: existing } = await supabase
    .from("project_types")
    .select("name")
    .eq("id", id)
    .single();
  const typeName = existing?.name ?? "type";

  const { error } = await supabase.from("project_types").delete().eq("id", id);
  if (error) {
    logServerError("projectTypes.remove", error);
    return fail(
      error.code === "23503"
        ? "That type is used by a project."
        : "Could not remove the type.",
      "/pm/utils",
    );
  }

  revalidatePath("/pm/utils");
  revalidatePath("/pm/new");
  redirect(
    await areaPath(
      `/pm/utils?ok=${encodeURIComponent(`Project type removed · ${typeName}`)}`,
    ),
  );
}
