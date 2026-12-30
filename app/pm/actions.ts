"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { getProfile } from "@/lib/auth";
import { formatJobNumber } from "@/lib/jobs";
import { isProjectColor, rotateColor } from "@/lib/colors";
import { holdWindow, validateProjectDates } from "@/lib/schedule";
import {
  addableFree,
  claimBreakdown,
  claimedQuantity,
  mergeClaims,
  projectFree,
  type AvailabilityClaim,
} from "@/lib/availability";
import { loadClaimsForWindow } from "@/lib/queries/project-availability";
import {
  loadCaseUnits,
  loadProjectCaseUnits,
} from "@/lib/queries/project-cases";
import { summarizeCaseUnits } from "@/lib/project-cases";
import { companyDay, formatDate } from "@/lib/when";
import { areaPath } from "@/lib/area.server";
import { isPmLike } from "@/lib/roles";
import { logServerError, friendlyDbError } from "@/lib/errors";
import { subrentLimitError } from "@/lib/subrent";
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
import type { Asset, ProjectItem, ProjectStatus } from "@/lib/types";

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
    color: formData.get("color")?.toString() ?? "#7e7e7e",
  });
  const schemaError = firstIssue(schemaResult);
  if (schemaError) {
    return { field: schemaError.field, error: schemaError.error };
  }

  // Moving the dates re-checks every own gear line on the new window, so a
  // move cannot put an exclusive item on two jobs or overfill bulk stock or
  // numbered units. Datetimes come back with seconds, so compare to the minute.
  const { data: currentWindow } = await supabase
    .from("projects")
    .select(
      "status, load_in_date, load_out_date, event_start_date, event_end_date",
    )
    .eq("id", id)
    .single();
  const toMinute = (value: string | null | undefined) =>
    value ? value.slice(0, 16) : null;
  const next = {
    load_in_date:
      loadIn !== undefined ? loadIn : toMinute(currentWindow?.load_in_date),
    load_out_date:
      loadOut !== undefined ? loadOut : toMinute(currentWindow?.load_out_date),
    event_start_date:
      eventStart !== undefined
        ? eventStart
        : (currentWindow?.event_start_date ?? null),
    event_end_date:
      eventEnd !== undefined
        ? eventEnd
        : (currentWindow?.event_end_date ?? null),
  };
  // Effective windows, load dates with the event-date fallback: a project
  // with no load dates moves its hold when the event dates change.
  const oldWindow = currentWindow ? holdWindow(currentWindow) : null;
  const newWindow = holdWindow(next);
  const windowChanged =
    oldWindow &&
    (toMinute(oldWindow.start) !== toMinute(newWindow.start) ||
      toMinute(oldWindow.end) !== toMinute(newWindow.end));
  const effectiveStatus = status ?? currentWindow?.status;
  if (windowChanged && effectiveStatus && active({ status: effectiveStatus })) {
    const clash = await windowClashOnMove(supabase, { id, ...next });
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

  revalidateProjectPaths(id);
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

  revalidateProjectPaths(id);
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

  const [{ data: project }, { data: tech }] = await Promise.all([
    supabase
      .from("projects")
      .select("status")
      .eq("id", projectId)
      .single(),
    supabase
      .from("profiles")
      .select("id, role, full_name")
      .eq("id", userId)
      .single(),
  ]);
  if (!project) return { error: "That project was not found." };
  if (project.status === "completed" || project.status === "cancelled") {
    return { error: "That project is completed or cancelled." };
  }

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

  revalidateProjectPaths(projectId);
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

  const [{ data: project }, { data: member }] = await Promise.all([
    supabase.from("projects").select("status").eq("id", projectId).single(),
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle(),
  ]);
  if (!project) return { error: "That project was not found." };
  if (project.status === "completed" || project.status === "cancelled") {
    return { error: "That project is completed or cancelled." };
  }

  const { error } = await supabase
    .from("project_assignments")
    .delete()
    .eq("project_id", projectId)
    .eq("user_id", userId);

  if (error) {
    logServerError("assignments.remove", error);
    return { error: "Could not remove that technician." };
  }

  revalidateProjectPaths(projectId);
  return { receipt: member?.full_name ?? "Technician" };
}

function revalidateProjectPaths(projectId: string) {
  revalidatePath(`/pm/projects/${projectId}`);
  revalidatePath(`/pm-inv/projects/${projectId}`);
}

const active = (project: { status: ProjectStatus }) =>
  project.status !== "completed" && project.status !== "cancelled";

// Moving a project's dates re-checks every own gear line on the new window.
// A serialized item or kit that would sit on two jobs, or a bulk/numbered line
// that no longer fits beside the jobs now overlapping it, refuses the move and
// names the holder. Sub-rented lines never touch owned stock.
async function windowClashOnMove(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  project: {
    id: string;
    load_in_date: string | null;
    load_out_date: string | null;
    event_start_date: string | null;
    event_end_date: string | null;
  },
): Promise<string | null> {
  const { data: own, error } = await fetchAllRows<ProjectItem>((from, to) =>
    supabase
      .from("project_items")
      .select("asset_id, model_id, case_id, quantity")
      .eq("project_id", project.id)
      .eq("subrent", false)
      .order("id")
      .range(from, to),
  );
  if (error) throw error;
  const assetIds = own.flatMap((line) => (line.asset_id ? [line.asset_id] : []));
  const caseIds = own.flatMap((line) => (line.case_id ? [line.case_id] : []));
  const ownCaseUnits = await loadProjectCaseUnits(supabase, project.id);
  const ownCaseSummary = summarizeCaseUnits(ownCaseUnits);
  const ownCaseDemand = new Map(
    ownCaseSummary.map((row) => [row.modelId, row.quantity]),
  );
  const modelIds = [
    ...new Set([
      ...own.flatMap((line) => (line.model_id ? [line.model_id] : [])),
      ...ownCaseSummary.map((row) => row.modelId),
    ]),
  ];
  if (assetIds.length === 0 && modelIds.length === 0 && caseIds.length === 0) {
    return null;
  }

  const assets = new Map<string, Pick<Asset, "id" | "kind" | "quantity" | "status">>();
  // Keep each query URL short; a big show can hold hundreds of asset lines.
  for (let i = 0; i < assetIds.length; i += 100) {
    const { data, error } = await supabase
      .from("assets")
      .select("id, kind, quantity, status")
      .in("id", assetIds.slice(i, i + 100));
    if (error) throw error;
    for (const asset of data ?? []) assets.set(asset.id, asset);
  }

  // Units in repair, missing or retired never count; checked-out ones may
  // return in time for a later window.
  const unitCounts = new Map(
    await Promise.all(
      modelIds.map(async (modelId) => {
        const { count, error: countError } = await supabase
          .from("numbered_units")
          .select("id", { head: true, count: "exact" })
          .eq("model_id", modelId)
          .in("status", ["available", "checked_out"])
          .is("deleted_at", null);
        if (countError) throw countError;
        return [modelId, count ?? 0] as const;
      }),
    ),
  );

  const claims = await loadClaimsForWindow(
    holdWindow(project),
    { assetIds, modelIds, caseIds },
    project.id,
  );

  // Reads "in stock" for bulk stock and "free" for numbered units.
  const shortage = (free: number, list: AvailabilityClaim[], unit: string) => {
    const breakdown = claimBreakdown(list);
    return `Only ${free} ${unit} on these dates${breakdown ? ` — ${breakdown}` : ""} — reduce this line or sub-rent the rest.`;
  };

  for (const line of own) {
    if (line.asset_id) {
      const asset = assets.get(line.asset_id);
      if (!asset) continue;
      const list = claims.byAsset.get(asset.id) ?? [];
      if (asset.kind !== "bulk") {
        const claim = list[0];
        if (claim) {
          return `Already on ${claim.jobId} (${formatDate(claim.loadIn) ?? "?"} → ${formatDate(claim.loadOut) ?? "?"}).`;
        }
        continue;
      }
      const free = projectFree(
        asset.status === "available" ? asset.quantity : 0,
        claimedQuantity(list),
      );
      if (line.quantity > free) {
        if (asset.status !== "available") {
          return `That bulk line's stock is ${asset.status.replace("_", " ")} and cannot be booked on these dates — reduce or remove the line.`;
        }
        return shortage(free, list, "in stock");
      }
    }
  }

  // Numbered units: loose count lines plus the units inside booked cases are
  // one demand per model, matched against the model's free stock.
  const ownLooseDemand = new Map<string, number>();
  for (const line of own) {
    if (!line.model_id) continue;
    ownLooseDemand.set(
      line.model_id,
      (ownLooseDemand.get(line.model_id) ?? 0) + line.quantity,
    );
  }
  for (const modelId of modelIds) {
    const demand =
      (ownLooseDemand.get(modelId) ?? 0) +
      (ownCaseDemand.get(modelId) ?? 0);
    if (demand === 0) continue;
    const list = claims.byModel.get(modelId) ?? [];
    const free = projectFree(unitCounts.get(modelId) ?? 0, claimedQuantity(list));
    if (demand > free) return shortage(free, list, "free");
  }

  for (const line of own) {
    if (!line.case_id) continue;
    const claim = claims.byCase.get(line.case_id)?.[0];
    if (claim) {
      return `Already on ${claim.jobId} (${formatDate(claim.loadIn) ?? "?"} → ${formatDate(claim.loadOut) ?? "?"}).`;
    }
  }
  return null;
}

// Anything currently checked out on this project: a scanned asset/unit, or a
// confirmed count for a model. The plan must not change under gear that is
// already physically out.
async function hasOpenCheckout(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  projectId: string,
  line: {
    asset_id: string | null;
    model_id: string | null;
    case_id?: string | null;
  },
): Promise<boolean> {
  const { data } = await supabase
    .from("checkouts")
    .select("asset_id, model_id, numbered_units(model_id, case_id)")
    .eq("project_id", projectId)
    .is("checked_in_at", null);
  return ((data ?? []) as unknown as {
    asset_id: string | null;
    model_id: string | null;
    numbered_units: { model_id: string | null; case_id: string | null } | null;
  }[]).some((row) => {
    if (line.case_id) return row.numbered_units?.case_id === line.case_id;
    if (line.asset_id) return row.asset_id === line.asset_id;
    return (
      row.model_id === line.model_id ||
      row.numbered_units?.model_id === line.model_id
    );
  });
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
  const caseId = text(formData, "case_id", 36);
  const kitId = text(formData, "kit_id", 36);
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
  const picked = [assetId, modelId, serializedModelId, caseId, kitId].filter(
    Boolean,
  ).length;
  if (picked !== 1) {
    return {
      error:
        "Pick exactly one asset, model, serialized model, flight case, or kit.",
    };
  }
  if ((caseId || kitId) && (quantity !== 1 || subrent)) {
    return { error: "A flight case or kit is one owned line with no quantity." };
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
    .select(
      "id, status, load_in_date, load_out_date, event_start_date, event_end_date",
    )
    .eq("id", projectId)
    .single();
  if (!project) return { error: "That project was not found." };
  if (!active(project)) {
    return { error: "That project is completed or cancelled." };
  }
  const window = holdWindow(project);

  // "Add N of a serialized model": resolve free units and insert them as
  // individual lines. All or nothing — the group is only added when every
  // requested unit is free. shortcut: resolve and insert are separate
  // statements, so two PMs grabbing the last few units at once could both
  // pass — the same known race as a single add, widened by N.
  if (serializedModelId) {
    // Cap the batch like addProjectLines: a group add never needs more than a
    // hundred, and an uncapped loop is a timeout at an auth boundary.
    const wanted = Math.min(quantity, 100);
    const [{ data: rawRows, error: rawRowsError }, { data: mineRows }] =
      await Promise.all([
        fetchAllRows<{ id: string; asset_tag: string | null }>((from, to) =>
          supabase
            .from("assets")
            .select("id, asset_tag")
            .eq("model_id", serializedModelId)
            .eq("kind", "serialized")
            .eq("status", "available")
            .order("asset_tag", { ascending: true })
            .order("id", { ascending: true })
            .range(from, to),
        ),
        supabase
          .from("project_items")
          .select("asset_id")
          .eq("project_id", projectId)
          .eq("subrent", false)
          .not("asset_id", "is", null),
      ]);
    if (rawRowsError) throw rawRowsError;
    const raw = rawRows;
    const alreadyOnProject = new Set(
      ((mineRows ?? []) as { asset_id: string | null }[])
        .map((row) => row.asset_id)
        .filter(Boolean) as string[],
    );
    const { data: kitMembers } = await supabase
      .from("kit_items")
      .select("asset_id");
    const inKit = new Set((kitMembers ?? []).map((row) => row.asset_id));
    const candidates = raw.filter(
      (asset) => !alreadyOnProject.has(asset.id) && !inKit.has(asset.id),
    );
    if (candidates.length === 0) {
      return { error: "No available units of that model." };
    }

    // A top-level serialized asset has no kit children, so its family is
    // itself: the unit is free unless another overlapping job holds it.
    const claims = await loadClaimsForWindow(
      window,
      { assetIds: candidates.map((asset) => asset.id) },
      projectId,
    );
    const eligible = candidates
      .filter((asset) => !claims.byAsset.get(asset.id)?.length)
      .slice(0, wanted);
    if (eligible.length < wanted) {
      const breakdown = claimBreakdown(
        mergeClaims(
          ...candidates.map((asset) => claims.byAsset.get(asset.id) ?? []),
        ),
      );
      return {
        error: `Only ${eligible.length} free on these dates${breakdown ? ` — ${breakdown}` : " — put the rest in the sub-rented section below"}.`,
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

    const firstTag = eligible[0].asset_tag;
    const lastTag = eligible[eligible.length - 1].asset_tag;
    const range = firstTag && lastTag ? ` · ${firstTag} … ${lastTag}` : "";
    revalidateProjectPaths(projectId);
    return {
      receipt: `${eligible.length} gear item${eligible.length === 1 ? "" : "s"} added${range}`,
    };
  }

  // Duplicates: an asset appears once, a model carries one own line and a
  // flight case appears once. (Asset and model dup checks ride along in the
  // parallel waves of their branches below.) A sub-rented item merges into
  // its existing line instead (below).
  if (caseId) {
    const { data: dup } = await supabase
      .from("project_items")
      .select("id")
      .eq("project_id", projectId)
      .eq("case_id", caseId)
      .maybeSingle();
    if (dup) return { error: "This flight case is already on the gear list." };
  } else if (kitId) {
    const { data: dup } = await supabase
      .from("project_items")
      .select("id")
      .eq("project_id", projectId)
      .eq("kit_id", kitId)
      .limit(1);
    if ((dup ?? []).length > 0) {
      return { error: "This kit is already on the gear list." };
    }
  }

  // What overlapping, still-active projects already hold of one asset or
  // model — the same rule the gear page shows.
  // shortcut: the check and the insert are separate statements, so two PMs
  // saving the last item at the same instant can both pass. Upgrade to a
  // security-definer RPC with a per-asset advisory lock if that ever happens.
  let addedAssetLabel: string | null = null;
  let addedCaseLabel: string | null = null;
  if (caseId) {
    const { data: unitCase } = await supabase
      .from("unit_cases")
      .select("id, code, name")
      .eq("id", caseId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!unitCase) return { error: "That flight case was not found." };
    const caseUnits = await loadCaseUnits(supabase, [caseId]);
    if (caseUnits.length === 0) {
      return { error: "That flight case is empty — add units before booking it." };
    }
    const summary = summarizeCaseUnits(caseUnits);
    const caseModelIds = summary.map((row) => row.modelId);
    const [claims, ownCaseUnits, ownLooseRows, totals] = await Promise.all([
      loadClaimsForWindow(
        window,
        { modelIds: caseModelIds, caseIds: [caseId] },
        projectId,
      ),
      loadProjectCaseUnits(supabase, projectId),
      supabase
        .from("project_items")
        .select("model_id, quantity")
        .eq("project_id", projectId)
        .eq("subrent", false)
        .not("model_id", "is", null),
      Promise.all(
        caseModelIds.map(async (modelId) => {
          const { count, error: countError } = await supabase
            .from("numbered_units")
            .select("id", { head: true, count: "exact" })
            .eq("model_id", modelId)
            .in("status", ["available", "checked_out"])
            .is("deleted_at", null);
          if (countError) throw countError;
          return [modelId, count ?? 0] as const;
        }),
      ),
    ]);
    const clash = claims.byCase.get(caseId)?.[0];
    if (clash) {
      return {
        error: `Already on ${clash.jobId} (${formatDate(clash.loadIn) ?? "?"} → ${formatDate(clash.loadOut) ?? "?"}).`,
      };
    }
    const ownCaseByModel = new Map(
      summarizeCaseUnits(ownCaseUnits).map((row) => [row.modelId, row.quantity]),
    );
    const ownLooseByModel = new Map<string, number>();
    for (const row of (ownLooseRows.data ?? []) as {
      model_id: string | null;
      quantity: number;
    }[]) {
      if (!row.model_id) continue;
      ownLooseByModel.set(
        row.model_id,
        (ownLooseByModel.get(row.model_id) ?? 0) + row.quantity,
      );
    }
    const totalsByModel = new Map(totals);
    for (const row of summary) {
      const list = claims.byModel.get(row.modelId) ?? [];
      const ownAllocated =
        (ownLooseByModel.get(row.modelId) ?? 0) +
        (ownCaseByModel.get(row.modelId) ?? 0);
      const free = addableFree(
        totalsByModel.get(row.modelId) ?? 0,
        claimedQuantity(list),
        ownAllocated,
      );
      if (free < row.quantity) {
        const breakdown = claimBreakdown(list);
        const label = [row.make, row.label].filter(Boolean).join(" ") || "that model";
        return {
          error: `Only ${free} free of ${label} on these dates${breakdown ? ` — ${breakdown}` : ""} — remove or reduce the other lines first.`,
        };
      }
    }
    addedCaseLabel = [unitCase.code, unitCase.name].filter(Boolean).join(" · ");
  }
  if (kitId) {
    const [{ data: kit }, { data: kitItemRows, error: kitItemsError }] =
      await Promise.all([
        supabase
          .from("kits")
          .select("id, name")
          .eq("id", kitId)
          .is("deleted_at", null)
          .maybeSingle(),
        supabase
          .from("kit_items")
          .select(
            "asset_id, assets(id, asset_tag, name, kind, status, deleted_at, models(name))",
          )
          .eq("kit_id", kitId)
          .order("asset_id"),
      ]);
    if (!kit) return { error: "That kit was not found." };
    if (kitItemsError) throw kitItemsError;
    const items = ((kitItemRows ?? []) as unknown as {
      asset_id: string;
      assets: {
        id: string;
        asset_tag: string | null;
        name: string | null;
        kind: string;
        status: string;
        deleted_at: string | null;
        models: { name: string | null } | null;
      } | null;
    }[])
      .map((row) => row.assets)
      .filter((asset): asset is NonNullable<typeof asset> => Boolean(asset));
    if (items.length === 0) {
      return { error: "That kit is empty — add assets to the kit first." };
    }
    if (items.some((item) => item.kind !== "serialized")) {
      return { error: "Kits can only contain serialized assets." };
    }
    const alreadyOnProject = new Set(
      ((await supabase
        .from("project_items")
        .select("asset_id")
        .eq("project_id", projectId)
        .in(
          "asset_id",
          items.map((item) => item.id),
        )).data ?? [])
        .map((row) => row.asset_id)
        .filter(Boolean) as string[],
    );
    if (alreadyOnProject.size > 0) {
      return {
        error:
          "One or more assets in that kit are already on this project's gear list.",
      };
    }
    const claims = await loadClaimsForWindow(
      window,
      { assetIds: items.map((item) => item.id) },
      projectId,
    );
    for (const item of items) {
      const label =
        [item.asset_tag, item.name ?? item.models?.name]
          .filter(Boolean)
          .join(" · ") || "Asset";
      if (item.deleted_at || item.status !== "available") {
        return {
          error: `Kit item ${label} is ${item.deleted_at ? "deleted" : item.status.replace("_", " ")} and cannot be booked.`,
        };
      }
      const claim = claims.byAsset.get(item.id)?.[0];
      if (claim) {
        return {
          error: `Kit item ${label} is already on ${claim.jobId} (${formatDate(claim.loadIn) ?? "?"} → ${formatDate(claim.loadOut) ?? "?"}).`,
        };
      }
    }
    const { error } = await supabase.from("project_items").insert(
      items.map((item) => ({
        project_id: projectId,
        asset_id: item.id,
        kit_id: kitId,
        quantity: 1,
        subrent: false,
        notes,
      })),
    );
    if (error) {
      logServerError("projectItems.createKit", error);
      return { error: friendlyDbError(error) ?? "Could not add that kit." };
    }
    // Kit lines are already the child asset rows; the generic insert below
    // would add an empty kit row that violates project_items_one_target.
    revalidateProjectPaths(projectId);
    return { receipt: `Kit ${kit.name}` };
  }
  if (assetId && !subrent) {
    // Dup check, asset row and the window claims never depend on each other:
    // one parallel wave instead of three sequential round-trips.
    const [{ data: dup }, { data: asset }, claims] = await Promise.all([
      supabase
        .from("project_items")
        .select("id")
        .eq("project_id", projectId)
        .eq("asset_id", assetId)
        .maybeSingle(),
      supabase
        .from("assets")
        .select(
          "id, kind, quantity, status, name, asset_tag, models(name)",
        )
        .eq("id", assetId)
        .single(),
      loadClaimsForWindow(window, { assetIds: [assetId] }, projectId),
    ]);
    if (dup) return { error: "This asset is already on the gear list." };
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

    if (asset.kind !== "bulk") {
      const claim = claims.byAsset.get(asset.id)?.[0];
      if (claim) {
        return {
          error: `Already on ${claim.jobId} (${formatDate(claim.loadIn) ?? "?"} → ${formatDate(claim.loadOut) ?? "?"}).`,
        };
      }
    } else {
      // Bulk: stock minus what overlapping jobs already took.
      const list = claims.byAsset.get(assetId) ?? [];
      const total = asset.status === "available" ? (asset.quantity ?? 0) : 0;
      const free = projectFree(total, claimedQuantity(list));
      const breakdown = claimBreakdown(list);
      if (free < quantity) {
        return {
          error: `Only ${free} in stock on these dates${breakdown ? ` — ${breakdown}` : ""} — put the rest in the sub-rented section below.`,
        };
      }
    }
  }

  if (modelId && !subrent) {
    // Numbered units: bookable count minus overlapping commitments. Units in
    // repair, missing or retired never count; checked-out ones may return in
    // time for a later window. One parallel wave: dup, count, claims and the
    // project's own case units are independent reads.
    const [{ data: dup }, { count: own }, claims, ownCaseUnits] =
      await Promise.all([
        supabase
          .from("project_items")
          .select("id")
          .eq("project_id", projectId)
          .eq("model_id", modelId!)
          .eq("subrent", false)
          .maybeSingle(),
        supabase
          .from("numbered_units")
          .select("id", { head: true, count: "exact" })
          .eq("model_id", modelId)
          .in("status", ["available", "checked_out"])
          .is("deleted_at", null),
        loadClaimsForWindow(window, { modelIds: [modelId] }, projectId),
        loadProjectCaseUnits(supabase, projectId),
      ]);
    if (dup) return { error: "This model already has an own line." };
    const ownCaseByModel = new Map(
      summarizeCaseUnits(ownCaseUnits).map(
        (row) => [row.modelId, row.quantity],
      ),
    );
    const list = claims.byModel.get(modelId) ?? [];
    const free = addableFree(
      own ?? 0,
      claimedQuantity(list),
      ownCaseByModel.get(modelId) ?? 0,
    );
    const breakdown = claimBreakdown(list);
    if (free < quantity) {
      return {
        error: `Only ${free} free on these dates${breakdown ? ` — ${breakdown}` : ""} — put the rest in the sub-rented section below.`,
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
        case_id: caseId ?? null,
        kit_id: kitId ?? null,
        supplier_id: subrent ? supplierId : null,
        quantity,
        subrent,
        notes,
      });
  if (error) {
    logServerError("projectItems.create", error);
    return { error: friendlyDbError(error) ?? "Could not add that line." };
  }

  let item = addedAssetLabel ?? addedCaseLabel ?? "Gear item";
  if (!addedAssetLabel && !addedCaseLabel && modelId) {
    const { data: model } = await supabase
      .from("models")
      .select("name, make")
      .eq("id", modelId)
      .single();
    item = [model?.make, model?.name].filter(Boolean).join(" ") || item;
  }

  revalidateProjectPaths(projectId);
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
    case_id?: string;
    kit_id?: string;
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
  const forms = items.slice(0, 100).flatMap((item) => {
    const fd = new FormData();
    fd.set("project_id", projectId);
    const qty = Number(item.quantity);
    fd.set("quantity", String(Number.isFinite(qty) && qty >= 1 ? Math.floor(qty) : 1));
    if (item.asset_id) fd.set("asset_id", String(item.asset_id));
    else if (item.model_id) fd.set("model_id", String(item.model_id));
    else if (item.serialized_model_id)
      fd.set("serialized_model_id", String(item.serialized_model_id));
    else if (item.case_id) fd.set("case_id", String(item.case_id));
    else if (item.kit_id) fd.set("kit_id", String(item.kit_id));
    else return [];
    return [fd];
  });
  // Run independent adds with bounded concurrency: the UI checks each row
  // already, and one shared validation pass per row can overlap safely.
  const results: FormState[] = new Array(forms.length);
  let nextForm = 0;
  async function worker() {
    while (nextForm < forms.length) {
      const index = nextForm++;
      results[index] = await addProjectLine(undefined, forms[index]);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(8, forms.length) }, () => worker()),
  );
  let added = 0;
  let firstError: string | null = null;
  for (const result of results) {
    if (result?.receipt) added++;
    if (result?.error) firstError ??= result.error;
  }
  if (added === 0) {
    return { error: firstError ?? "Could not add that gear." };
  }
  revalidateProjectPaths(projectId);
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

  const [{ data: line }, { data: project }] = await Promise.all([
    supabase
      .from("project_items")
      .select(
        "id, asset_id, model_id, case_id, kit_id, supplier_id, subrent, quantity",
      )
      .eq("id", id)
      .eq("project_id", projectId)
      .maybeSingle(),
    supabase
      .from("projects")
      .select(
        "id, status, load_in_date, load_out_date, event_start_date, event_end_date",
      )
      .eq("id", projectId)
      .single(),
  ]);
  if (!project || !active(project)) {
    return { error: "That project is completed or cancelled." };
  }
  if (!line) return { error: "That line is not on this project." };
  const window = holdWindow(project);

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

  if (line.case_id && quantity !== 1) {
    return {
      field: "quantity",
      error: "A flight case is one line; remove it and book another case instead.",
    };
  }

  if (line.asset_id && !line.subrent) {
    const { data: asset } = await supabase
      .from("assets")
      .select("kind, quantity, status")
      .eq("id", line.asset_id)
      .single();
    if (!asset) return { error: "That asset was not found." };

    if (asset.kind !== "bulk") {
      if (quantity !== 1) {
        return { field: "quantity", error: "Kits and individual items are one line each." };
      }
    } else if (quantity !== line.quantity) {
      // The ask replaces this line's quantity, so only other jobs' claims
      // count against it.
      const claimsList =
        (
          await loadClaimsForWindow(
            window,
            { assetIds: [line.asset_id] },
            projectId,
          )
        ).byAsset.get(line.asset_id) ?? [];
      const total = asset.status === "available" ? (asset.quantity ?? 0) : 0;
      const free = projectFree(total, claimedQuantity(claimsList));
      const breakdown = claimBreakdown(claimsList);
      if (free < quantity) {
        return {
          field: "quantity",
          error: `Only ${free} in stock on these dates${breakdown ? ` — ${breakdown}` : ""} — put the rest in sub-rent.`,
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
    const claims = await loadClaimsForWindow(
      window,
      { modelIds: [line.model_id] },
      projectId,
    );
    const ownCaseByModel = new Map(
      summarizeCaseUnits(await loadProjectCaseUnits(supabase, projectId)).map(
        (row) => [row.modelId, row.quantity],
      ),
    );
    const list = claims.byModel.get(line.model_id) ?? [];
    const free = addableFree(
      own ?? 0,
      claimedQuantity(list),
      ownCaseByModel.get(line.model_id) ?? 0,
    );
    const breakdown = claimBreakdown(list);
    if (free < quantity) {
      return {
        field: "quantity",
        error: `Only ${free} free on these dates${breakdown ? ` — ${breakdown}` : ""} — put the rest in sub-rent.`,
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

  revalidateProjectPaths(projectId);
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

  const [{ data: line }, { data: project }] = await Promise.all([
    supabase
      .from("project_items")
      .select(
        "asset_id, model_id, case_id, assets(name, asset_tag, models(name)), models(name, make), unit_cases(code, name)",
      )
      .eq("id", id)
      .eq("project_id", projectId)
      .maybeSingle(),
    supabase.from("projects").select("status").eq("id", projectId).single(),
  ]);
  if (project && !active(project)) {
    return { error: "That project is completed or cancelled." };
  }
  if (
    line &&
    (await hasOpenCheckout(supabase, projectId, {
      asset_id: line.asset_id,
      model_id: line.model_id,
      case_id: line.case_id,
    }))
  ) {
    return { error: "Check the gear back in before removing this line." };
  }

  const asset = line?.assets;
  const model = line?.models;
  const unitCase = line?.unit_cases;
  const item =
    [asset?.asset_tag, asset?.name ?? asset?.models?.name]
      .filter(Boolean)
      .join(" · ") ||
    [unitCase?.code, unitCase?.name].filter(Boolean).join(" · ") ||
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

  revalidateProjectPaths(projectId);
  return { receipt: item };
}

// Remove any selected gear lines in one go (one request instead of one per
// row). Each checkbox carries a JSON array so group rows remove their lines.
export async function removeProjectGear(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const projectId = text(formData, "project_id", 36);
  if (!projectId) return { error: "Missing project." };
  const ids = [
    ...new Set(
      formData
        .getAll("line_ids")
        .flatMap((value) => {
          const raw = String(value);
          if (!raw.startsWith("[")) return [raw];
          try {
            const parsed: unknown = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed.map(String) : [];
          } catch {
            return [];
          }
        })
        .filter(Boolean),
    ),
  ];
  if (ids.length === 0) return { error: "Select at least one gear item." };

  const [{ data: project }, { data: lines }, { data: openRows }] =
    await Promise.all([
      supabase.from("projects").select("status").eq("id", projectId).single(),
      supabase
        .from("project_items")
        .select("id, asset_id, model_id, case_id")
        .eq("project_id", projectId)
        .in("id", ids),
      supabase
        .from("checkouts")
        .select("asset_id, model_id, numbered_units(model_id, case_id)")
        .eq("project_id", projectId)
        .is("checked_in_at", null),
    ]);
  if (!project || !active(project)) {
    return { error: "That project is completed or cancelled." };
  }

  const selected = (lines ?? []) as {
    id: string;
    asset_id: string | null;
    model_id: string | null;
    case_id: string | null;
  }[];
  if (selected.length === 0) {
    return { error: "Those gear lines are no longer on this project." };
  }

  const open = (openRows ?? []) as unknown as {
    asset_id: string | null;
    model_id: string | null;
    numbered_units: { model_id: string | null; case_id: string | null } | null;
  }[];
  const openAssetIds = new Set(
    open.map((row) => row.asset_id).filter(Boolean) as string[],
  );
  const openModelIds = new Set(
    [
      ...open.map((row) => row.model_id),
      ...open.map((row) => row.numbered_units?.model_id),
    ].filter(Boolean) as string[],
  );
  const openCaseIds = new Set(
    open
      .map((row) => row.numbered_units?.case_id)
      .filter(Boolean) as string[],
  );
  if (
    selected.some(
      (line) =>
        (line.asset_id && openAssetIds.has(line.asset_id)) ||
        (line.model_id && openModelIds.has(line.model_id)) ||
        (line.case_id && openCaseIds.has(line.case_id)),
    )
  ) {
    return { error: "Check the gear back in before removing it." };
  }

  const { error } = await supabase
    .from("project_items")
    .delete()
    .eq("project_id", projectId)
    .in("id", selected.map((line) => line.id));
  if (error) {
    logServerError("projectItems.removeMany", error);
    return { error: friendlyDbError(error) ?? "Could not remove that gear." };
  }

  revalidateProjectPaths(projectId);
  return {
    receipt: `${selected.length} gear item${selected.length === 1 ? "" : "s"} removed`,
  };
}

// Remove a kit and all of its component asset lines in one go.
export async function removeProjectKit(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const projectId = text(formData, "project_id", 36);
  const kitId = text(formData, "kit_id", 36);
  if (!projectId || !kitId) return { error: "Missing kit." };

  const { data: project } = await supabase
    .from("projects")
    .select("status")
    .eq("id", projectId)
    .single();
  if (!project || !active(project)) {
    return { error: "That project is completed or cancelled." };
  }

  const { data: kit } = await supabase
    .from("kits")
    .select("name")
    .eq("id", kitId)
    .maybeSingle();
  const { data: lines } = await supabase
    .from("project_items")
    .select("id, asset_id")
    .eq("project_id", projectId)
    .eq("kit_id", kitId);
  const kitLines = (lines ?? []) as { id: string; asset_id: string | null }[];
  if (kitLines.length === 0) {
    return { error: "That kit is not on this project." };
  }
  const assetIds = kitLines
    .map((line) => line.asset_id)
    .filter((id): id is string => Boolean(id));
  if (assetIds.length > 0) {
    const { data: open } = await supabase
      .from("checkouts")
      .select("id")
      .eq("project_id", projectId)
      .is("checked_in_at", null)
      .in("asset_id", assetIds)
      .limit(1);
    if ((open ?? []).length > 0) {
      return { error: "Check the kit's gear back in before removing it." };
    }
  }

  const { error } = await supabase
    .from("project_items")
    .delete()
    .eq("project_id", projectId)
    .eq("kit_id", kitId);
  if (error) {
    logServerError("projectItems.removeKit", error);
    return { error: friendlyDbError(error) ?? "Could not remove that kit." };
  }

  revalidateProjectPaths(projectId);
  return { receipt: kit?.name ? `Kit ${kit.name} removed` : "Kit removed" };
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

  revalidateProjectPaths(projectId);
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

  const { error } = await supabase
    .from("clients")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .is("deleted_at", null);
  if (error) {
    logServerError("clients.remove", error);
    redirect(
      await areaPath(
        `/pm/clients?error=${encodeURIComponent(
          friendlyDbError(error) ?? "Could not archive the client.",
        )}`,
      ),
    );
  }

  revalidatePath("/pm/clients");
  revalidatePath("/pm/new");
  revalidatePath("/pm-inv/clients");
  redirect(
    await areaPath(
      `/pm/clients?ok=${encodeURIComponent(`Client archived · ${name}`)}`,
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

  const { error } = await supabase
    .from("clients")
    .update({ deleted_at: new Date().toISOString() })
    .in("id", ids)
    .is("deleted_at", null);
  if (error) {
    logServerError("clients.removeMany", error);
    return {
      error: friendlyDbError(error) ?? "Could not archive the selected clients.",
    };
  }

  revalidatePath("/pm/clients");
  revalidatePath("/pm/new");
  revalidatePath("/pm-inv/clients");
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

  revalidatePath("/pm/venues");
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
  if (!id) return fail("Missing venue id.", "/pm/venues");

  const { data: existing } = await supabase
    .from("venues")
    .select("name")
    .eq("id", id)
    .single();
  const venueName = existing?.name ?? "venue";

  const { error } = await supabase
    .from("venues")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .is("deleted_at", null);
  if (error) {
    logServerError("venues.remove", error);
    return fail(
      friendlyDbError(error) ?? "Could not archive the venue.",
      "/pm/venues",
    );
  }

  revalidatePath("/pm/venues");
  revalidatePath("/pm-inv/venues");
  redirect(
    await areaPath(
      `/pm/venues?ok=${encodeURIComponent(`Venue archived · ${venueName}`)}`,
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

// Edit a venue from its modal in Venues.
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

  revalidatePath("/pm/venues");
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

  const { error } = await supabase
    .from("project_types")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .is("deleted_at", null);
  if (error) {
    logServerError("projectTypes.remove", error);
    return fail(
      friendlyDbError(error) ?? "Could not archive the project type.",
      "/pm/utils",
    );
  }

  revalidatePath("/pm/utils");
  revalidatePath("/pm/new");
  revalidatePath("/pm-inv/utils");
  redirect(
    await areaPath(
      `/pm/utils?ok=${encodeURIComponent(`Project type archived · ${typeName}`)}`,
    ),
  );
}
