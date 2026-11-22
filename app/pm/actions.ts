"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { formatJobNumber } from "@/lib/jobs";
import { windowsOverlap } from "@/lib/schedule";
import { logServerError } from "@/lib/errors";
import type { ProjectStatus } from "@/lib/types";

function fail(message: string, path = "/pm/new"): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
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
  const eventStart = text(formData, "event_start_date", 10);
  const eventEnd = text(formData, "event_end_date", 10);
  if (loadIn && loadOut && loadOut < loadIn) {
    fail("Load-out can't be before load-in.");
  }
  // The event sits inside the load window: gear goes in before the show
  // and comes out after it.
  if (eventStart && eventEnd && eventEnd < eventStart) {
    fail("Event end can't be before event start.");
  }
  if (loadIn && eventStart && loadIn > eventStart) {
    fail("Load-in can't be after the event starts.");
  }
  if (loadOut && eventEnd && loadOut < eventEnd) {
    fail("Load-out can't be before the event ends.");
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

  const loadIn = formData.has("load_in_date")
    ? text(formData, "load_in_date", 10)
    : undefined;
  const loadOut = formData.has("load_out_date")
    ? text(formData, "load_out_date", 10)
    : undefined;
  const eventStart = formData.has("event_start_date")
    ? text(formData, "event_start_date", 10)
    : undefined;
  const eventEnd = formData.has("event_end_date")
    ? text(formData, "event_end_date", 10)
    : undefined;
  if (
    (loadIn ?? loadOut) &&
    (loadIn ?? loadOut)! < (loadOut ?? loadIn)!
  ) {
    redirect(
      `/pm/projects/${id}?error=${encodeURIComponent(
        "Load-out can't be before load-in.",
      )}`,
    );
  }
  if (
    (eventStart ?? eventEnd) &&
    (eventStart ?? eventEnd)! > (eventEnd ?? eventStart)!
  ) {
    redirect(
      `/pm/projects/${id}?error=${encodeURIComponent(
        "Event end can't be before event start.",
      )}`,
    );
  }
  if (loadIn && eventStart && loadIn > eventStart) {
    redirect(
      `/pm/projects/${id}?error=${encodeURIComponent(
        "Load-in can't be after the event starts.",
      )}`,
    );
  }
  if (loadOut && eventEnd && loadOut < eventEnd) {
    redirect(
      `/pm/projects/${id}?error=${encodeURIComponent(
        "Load-out can't be before the event ends.",
      )}`,
    );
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
    redirect(
      `/pm/projects/${id}?error=${encodeURIComponent("Could not save the changes.")}`,
    );
  }

  revalidatePath(`/pm/projects/${id}`);
  revalidatePath("/pm");
  redirect(`/pm/projects/${id}`);
}

export async function assignTech(formData: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "PM") {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const projectId = text(formData, "project_id", 36);
  const userId = text(formData, "user_id", 36);
  const detail = `/pm/projects/${projectId}`;
  if (!projectId || !userId) fail("Missing project or technician.", detail);

  const { data: project } = await supabase
    .from("projects")
    .select("status")
    .eq("id", projectId)
    .single();
  if (!project) fail("That project was not found.", detail);
  if (project.status === "completed" || project.status === "cancelled") {
    fail("That project is completed or cancelled.", detail);
  }

  const { data: tech } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", userId)
    .single();
  if (!tech || tech.role !== "TECH") fail("Pick a technician account.", detail);

  const { error } = await supabase
    .from("project_assignments")
    .insert({ project_id: projectId, user_id: userId });
  if (error) {
    logServerError("assignments.create", error);
    fail(
      error.code === "23505"
        ? "That technician is already on the crew."
        : "Could not assign that technician.",
      detail,
    );
  }

  revalidatePath(`/pm/projects/${projectId}`);
  // Stay at the crew list, not the top of the page.
  redirect(`/pm/projects/${projectId}#crew`);
}

export async function removeTech(formData: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "PM") {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const projectId = text(formData, "project_id", 36);
  const userId = text(formData, "user_id", 36);
  const detail = `/pm/projects/${projectId}`;
  if (!projectId || !userId) fail("Missing project or technician.", detail);

  const { data: project } = await supabase
    .from("projects")
    .select("status")
    .eq("id", projectId)
    .single();
  if (!project) fail("That project was not found.", detail);
  if (project.status === "completed" || project.status === "cancelled") {
    fail("That project is completed or cancelled.", detail);
  }

  const { error } = await supabase
    .from("project_assignments")
    .delete()
    .eq("project_id", projectId)
    .eq("user_id", userId);

  if (error) {
    logServerError("assignments.remove", error);
    fail("Could not remove that technician.", detail);
  }

  revalidatePath(`/pm/projects/${projectId}`);
  redirect(`/pm/projects/${projectId}#crew`);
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

// One line = one asset (serialized, kit, bulk with a count) or one model
// count (numbered units, or subrented bulk). Own lines must fit the window;
// subrent lines bypass every availability rule.
export async function addProjectLine(formData: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "PM") {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const projectId = text(formData, "project_id", 36);
  const assetId = text(formData, "asset_id", 36);
  const modelId = text(formData, "model_id", 36);
  const quantity = Number(formData.get("quantity") ?? 1);
  const subrent = formData.get("subrent") === "on";
  const notes = text(formData, "notes", 200);
  const detail = `/pm/projects/${projectId ?? ""}`;
  // Rejections keep the picker search so the PM does not retype it.
  const lineq = text(formData, "lineq", 120) ?? "";
  function failLine(message: string): never {
    redirect(
      `${detail}?error=${encodeURIComponent(message)}&lineq=${encodeURIComponent(lineq)}`,
    );
  }

  if (!projectId) fail("Missing project.", "/pm");
  if (Boolean(assetId) === Boolean(modelId)) {
    failLine("Pick exactly one asset or model.");
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10000) {
    failLine("Quantity must be a whole number from 1 to 10000.");
  }

  const { data: project } = await supabase
    .from("projects")
    .select("id, status, load_in_date, load_out_date")
    .eq("id", projectId)
    .single();
  if (!project) fail("That project was not found.", "/pm");
  if (!active(project)) {
    failLine("That project is completed or cancelled.");
  }

  // Duplicates: an asset appears once; a model carries one own line (subrent
  // lines may repeat).
  if (assetId) {
    const { data: dup } = await supabase
      .from("project_items")
      .select("id")
      .eq("project_id", projectId)
      .eq("asset_id", assetId)
      .maybeSingle();
    if (dup) failLine("This asset is already on the gear list.");
  } else if (!subrent) {
    const { data: dup } = await supabase
      .from("project_items")
      .select("id")
      .eq("project_id", projectId)
      .eq("model_id", modelId!)
      .eq("subrent", false)
      .maybeSingle();
    if (dup) failLine("This model already has an own line.");
  }

  // What overlapping, still-active projects already committed of one asset
  // or model — the shared base of the bulk and unit availability rules.
  const committedOnWindow = async (column: "asset" | "model", id: string) => {
    const query = supabase
      .from("project_items")
      .select("quantity, projects(id, job_id, status, load_in_date, load_out_date)")
      .neq("project_id", projectId)
      .eq("subrent", false);
    const { data: rows } = await (column === "asset"
      ? query.eq("asset_id", id)
      : query.eq("model_id", id));
    return (rows ?? []).filter(
      (row: { projects: ClashingProject | null; quantity: number }) =>
        row.projects &&
        active(row.projects) &&
        windowsOverlap(
          project.load_in_date,
          project.load_out_date,
          row.projects.load_in_date,
          row.projects.load_out_date,
        ),
    );
  };

  if (assetId && !subrent) {
    const { data: asset } = await supabase
      .from("assets")
      .select("id, parent_kit_id, kind, quantity")
      .eq("id", assetId)
      .single();
    if (!asset) failLine("That asset was not found.");

    if (asset.kind === "serialized" || asset.kind === "kit") {
      // The clash check sees through kit membership both ways: a kit's child
      // is blocked when the kit (or the child) is booked, and booking a kit
      // is blocked when any of its children is already loose on a clash.
      const clashIds = new Set<string>([asset.id]);
      if (asset.parent_kit_id) clashIds.add(asset.parent_kit_id);
      if (asset.kind === "kit") {
        const { data: children } = await supabase
          .from("assets")
          .select("id")
          .eq("parent_kit_id", assetId);
        for (const child of children ?? []) clashIds.add(child.id);
      }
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
        fail(
          `Already on ${hit.projects.job_id} (${hit.projects.load_in_date ?? "?"} → ${hit.projects.load_out_date ?? "?"}).`,
          detail,
        );
      }
    } else {
      // Bulk: own quantity minus what overlapping jobs already took.
      const rows = await committedOnWindow("asset", assetId);
      const committed = rows.reduce((sum, row) => sum + row.quantity, 0);
      if ((asset.quantity ?? 0) - committed < quantity) {
        fail(
          `Only ${Math.max(0, (asset.quantity ?? 0) - committed)} in stock on these dates — put the rest on a subrent line.`,
          detail,
        );
      }
    }
  }

  if (modelId && !subrent) {
    // Numbered units: active count minus overlapping commitments.
    const { count: own } = await supabase
      .from("numbered_units")
      .select("id", { head: true, count: "exact" })
      .eq("model_id", modelId)
      .is("deleted_at", null);
    const rows = await committedOnWindow("model", modelId);
    const committed = rows.reduce((sum, row) => sum + row.quantity, 0);
    if ((own ?? 0) - committed < quantity) {
      fail(
        `Only ${Math.max(0, (own ?? 0) - committed)} free on these dates — put the rest on a subrent line.`,
        detail,
      );
    }
  }

  const { error } = await supabase.from("project_items").insert({
    project_id: projectId,
    asset_id: assetId ?? null,
    model_id: modelId ?? null,
    quantity,
    subrent,
    notes,
  });
  if (error) {
    logServerError("projectItems.create", error);
    failLine("Could not add that line.");
  }

  revalidatePath(detail);
  redirect(detail);
}

export async function removeProjectLine(formData: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "PM") {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const id = text(formData, "id", 36);
  const projectId = text(formData, "project_id", 36);
  const detail = `/pm/projects/${projectId ?? ""}`;
  if (!id || !projectId) fail("Missing gear line.", detail);

  const { error } = await supabase
    .from("project_items")
    .delete()
    .eq("id", id)
    .eq("project_id", projectId);

  if (error) {
    logServerError("projectItems.remove", error);
    fail("Could not remove that line.", detail);
  }

  revalidatePath(detail);
  redirect(detail);
}

export async function createClient(formData: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "PM") {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const name = text(formData, "name", 120);
  if (!name) fail("Give the client a name.", "/pm/clients");

  const { error } = await supabase.from("clients").insert({
    name,
    contact: text(formData, "contact", 120),
    phones: text(formData, "phones", 500),
    website: text(formData, "website", 240),
    email: text(formData, "email", 160),
    notes: text(formData, "notes", 500),
  });
  if (error) {
    logServerError("clients.create", error);
    fail("Could not save the client.", "/pm/clients");
  }

  revalidatePath("/pm/clients");
  revalidatePath("/pm/new");
  redirect("/pm/clients");
}

export async function updateClient(formData: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "PM") {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const id = text(formData, "id", 36);
  if (!id) fail("Missing client id.", "/pm/clients");

  const { error } = await supabase
    .from("clients")
    .update({
      name: text(formData, "name", 120),
      contact: text(formData, "contact", 120),
      phones: text(formData, "phones", 500),
      website: text(formData, "website", 240),
      email: text(formData, "email", 160),
      notes: text(formData, "notes", 500),
    })
    .eq("id", id);

  if (error) {
    logServerError("clients.update", error);
    fail("Could not save the changes.", "/pm/clients");
  }

  revalidatePath("/pm/clients");
  revalidatePath("/pm/new");
  redirect("/pm/clients");
}

export async function createVenue(formData: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "PM") {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const name = text(formData, "name", 120);
  if (!name) fail("Give the venue a name.", "/pm/utils");

  const { error } = await supabase.from("venues").insert({
    name,
    address: text(formData, "address", 240),
    gmap_url: text(formData, "gmap_url", 500),
    notes: text(formData, "notes", 500),
  });
  if (error) {
    logServerError("venues.create", error);
    fail("Could not save the venue.", "/pm/utils");
  }

  revalidatePath("/pm/utils");
  revalidatePath("/pm/new");
  redirect("/pm/utils");
}

export async function removeVenue(formData: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "PM") {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const id = text(formData, "id", 36);
  if (!id) fail("Missing venue id.", "/pm/utils");

  const { error } = await supabase.from("venues").delete().eq("id", id);
  if (error) {
    logServerError("venues.remove", error);
    fail(
      error.code === "23503"
        ? "That venue is used by a project."
        : "Could not remove the venue.",
      "/pm/utils",
    );
  }

  revalidatePath("/pm/utils");
  redirect("/pm/utils");
}

export async function removeProjectType(formData: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "PM") {
    redirect("/no-access");
  }
  const supabase = await createServerClient();

  const id = text(formData, "id", 36);
  if (!id) fail("Missing type id.", "/pm/utils");

  const { error } = await supabase.from("project_types").delete().eq("id", id);
  if (error) {
    logServerError("projectTypes.remove", error);
    fail(
      error.code === "23503"
        ? "That type is used by a project."
        : "Could not remove the type.",
      "/pm/utils",
    );
  }

  revalidatePath("/pm/utils");
  revalidatePath("/pm/new");
  redirect("/pm/utils");
}
