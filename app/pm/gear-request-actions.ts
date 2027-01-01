"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { isPmLike } from "@/lib/roles";
import { logServerError, friendlyDbError } from "@/lib/errors";
import { text } from "@/lib/validate";
import { addProjectLine } from "./actions";

export type ReviewRequestState =
  | { error?: string; receipt?: string }
  | undefined;

type PendingRequest = {
  id: string;
  project_id: string;
  asset_id: string | null;
  model_id: string | null;
  serialized_model_id: string | null;
  case_id: string | null;
  kit_id: string | null;
  subrent: boolean;
  supplier_id: string | null;
  quantity: number;
  notes: string | null;
  status: string;
};

function revalidateRequestPaths(projectId: string) {
  revalidatePath(`/pm/projects/${projectId}`);
  revalidatePath(`/pm-inv/projects/${projectId}`);
  revalidatePath(`/tech/projects/${projectId}`);
}

async function approveOne(
  requestId: string,
  profileId: string,
): Promise<{ error?: string; receipt?: string; projectId?: string }> {
  const supabase = await createServerClient();
  const { data: raw, error: loadError } = await supabase
    .from("project_gear_requests")
    .select(
      "id, project_id, asset_id, model_id, serialized_model_id, case_id, kit_id, subrent, supplier_id, quantity, notes, status",
    )
    .eq("id", requestId)
    .maybeSingle();
  if (loadError || !raw) return { error: "That gear request was not found." };
  const request = raw as unknown as PendingRequest;
  if (request.status !== "pending") {
    return { error: "That request has already been reviewed." };
  }

  const formData = new FormData();
  formData.set("project_id", request.project_id);
  formData.set("quantity", String(request.quantity ?? 1));
  if (request.notes) formData.set("notes", request.notes);
  if (request.asset_id) formData.set("asset_id", request.asset_id);
  else if (request.serialized_model_id) {
    formData.set("serialized_model_id", request.serialized_model_id);
  } else if (request.model_id && request.subrent) {
    formData.set("subrent", "on");
    formData.set("model_id", request.model_id);
    if (request.supplier_id) formData.set("supplier_id", request.supplier_id);
  } else if (request.model_id) formData.set("model_id", request.model_id);
  else if (request.case_id) formData.set("case_id", request.case_id);
  else if (request.kit_id) formData.set("kit_id", request.kit_id);
  else return { error: "That request has no gear item." };

  const added = await addProjectLine(undefined, formData);
  if (added?.error) {
    return { error: added.error, projectId: request.project_id };
  }

  let linked: { id: string } | null = null;
  if (request.asset_id || request.case_id || request.kit_id || (request.model_id && !request.serialized_model_id)) {
    let itemQuery = supabase
      .from("project_items")
      .select("id")
      .eq("project_id", request.project_id);
    if (request.asset_id) itemQuery = itemQuery.eq("asset_id", request.asset_id);
    else if (request.model_id) {
      itemQuery = itemQuery.eq("model_id", request.model_id);
      if (request.subrent) itemQuery = itemQuery.eq("subrent", true);
    } else if (request.case_id) itemQuery = itemQuery.eq("case_id", request.case_id);
    else if (request.kit_id) itemQuery = itemQuery.eq("kit_id", request.kit_id);
    const { data } = await itemQuery
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    linked = data ?? null;
  }

  const { error: updateError } = await supabase
    .from("project_gear_requests")
    .update({
      status: "approved",
      reviewed_by: profileId,
      reviewed_at: new Date().toISOString(),
      project_item_id: linked?.id ?? null,
    })
    .eq("id", requestId)
    .eq("status", "pending");
  if (updateError) {
    logServerError("pm.gearRequests.approve", updateError);
    return {
      error:
        friendlyDbError(updateError) ??
        "Gear was added, but the request could not be marked approved.",
      projectId: request.project_id,
    };
  }

  return { receipt: added?.receipt ?? "Gear request approved", projectId: request.project_id };
}

export async function approveGearRequest(
  _prev: ReviewRequestState,
  formData: FormData,
): Promise<ReviewRequestState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    return { error: "Only project managers can approve gear requests." };
  }
  const requestId = text(formData, "request_id", 36);
  if (!requestId) return { error: "Missing gear request." };
  const result = await approveOne(requestId, profile.id);
  if (result.projectId) revalidateRequestPaths(result.projectId);
  if (result.error) return { error: result.error };
  return { receipt: result.receipt };
}

export async function rejectGearRequest(
  _prev: ReviewRequestState,
  formData: FormData,
): Promise<ReviewRequestState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    return { error: "Only project managers can reject gear requests." };
  }
  const requestId = text(formData, "request_id", 36);
  const reviewNote = text(formData, "review_note", 300);
  if (!requestId) return { error: "Missing gear request." };

  const supabase = await createServerClient();
  const { data: raw, error: loadError } = await supabase
    .from("project_gear_requests")
    .select("id, project_id, status")
    .eq("id", requestId)
    .maybeSingle();
  if (loadError || !raw) return { error: "That gear request was not found." };
  if (raw.status !== "pending") {
    return { error: "That request has already been reviewed." };
  }

  const { error } = await supabase
    .from("project_gear_requests")
    .update({
      status: "rejected",
      reviewed_by: profile.id,
      reviewed_at: new Date().toISOString(),
      review_note: reviewNote,
    })
    .eq("id", requestId)
    .eq("status", "pending");
  if (error) {
    logServerError("pm.gearRequests.reject", error);
    return { error: friendlyDbError(error) ?? "Could not reject that request." };
  }
  revalidateRequestPaths(raw.project_id);
  return { receipt: "Gear request rejected" };
}

export async function approveGearRequests(
  _prev: ReviewRequestState,
  formData: FormData,
): Promise<ReviewRequestState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    return { error: "Only project managers can approve gear requests." };
  }
  const projectId = text(formData, "project_id", 36);
  let ids: string[] = [];
  try {
    const parsed: unknown = JSON.parse(
      formData.get("request_ids")?.toString() ?? "[]",
    );
    if (Array.isArray(parsed)) {
      ids = [
        ...new Set(parsed.map((value) => String(value)).filter(Boolean)),
      ];
    }
  } catch {
    ids = [];
  }
  if (!projectId) return { error: "Missing project." };
  if (ids.length === 0) return { error: "Select at least one request." };

  let approved = 0;
  let firstError: string | null = null;
  for (const requestId of ids.slice(0, 100)) {
    const result = await approveOne(requestId, profile.id);
    if (result.error) firstError ??= result.error;
    else approved += 1;
  }

  revalidateRequestPaths(projectId);
  if (approved === 0) {
    return { error: firstError ?? "Could not approve those requests." };
  }
  return {
    receipt: `${approved} gear request${approved === 1 ? "" : "s"} approved`,
    error:
      approved < ids.length && firstError
        ? `${ids.length - approved} could not be approved — ${firstError}`
        : undefined,
  };
}

export async function approveAllGearRequests(
  _prev: ReviewRequestState,
  formData: FormData,
): Promise<ReviewRequestState> {
  const profile = await getProfile();
  if (!profile || !isPmLike(profile.role)) {
    return { error: "Only project managers can approve gear requests." };
  }
  const projectId = text(formData, "project_id", 36);
  if (!projectId) return { error: "Missing project." };

  const supabase = await createServerClient();
  const { data: rows, error } = await supabase
    .from("project_gear_requests")
    .select("id")
    .eq("project_id", projectId)
    .eq("status", "pending")
    .order("created_at", { ascending: true });
  if (error) {
    logServerError("pm.gearRequests.approveAll.load", error);
    return { error: "Could not load pending requests." };
  }
  const pending = (rows ?? []) as { id: string }[];
  if (pending.length === 0) return { error: "No pending requests." };

  let approved = 0;
  let firstError: string | null = null;
  for (const row of pending) {
    const result = await approveOne(row.id, profile.id);
    if (result.error) firstError ??= result.error;
    else approved += 1;
  }

  revalidateRequestPaths(projectId);
  if (approved === 0) {
    return { error: firstError ?? "Could not approve those requests." };
  }
  return {
    receipt: `${approved} gear request${approved === 1 ? "" : "s"} approved`,
    error:
      approved < pending.length && firstError
        ? `${pending.length - approved} could not be approved — ${firstError}`
        : undefined,
  };
}
