"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { generateAssetTag, rootCategoryCode } from "@/lib/assets";
import { deviceCodePrefix } from "@/lib/devices";
import { number, text, ValidationError } from "@/lib/validate";
import { logServerError } from "@/lib/errors";
import type { AssetStatus } from "@/lib/types";

const DEVICE_STATUSES: AssetStatus[] = ["available", "in_repair", "retired"];
const CHUNK = 500;

function fail(message: string, path = "/inv/devices"): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

// Batch add: one RPC reserves the numbers, then the rows are inserted in
// chunks. Codes are formatted here and never regenerated.
export async function createDevices(formData: FormData) {
  const supabase = await createServerClient();
  const modelId = text(formData, "model_id");
  if (!modelId) fail("Pick a model.", "/inv/devices/new");

  try {
    const quantity = number(formData, "quantity", "Quantity", {
      min: 1,
      max: 5000,
      required: true,
    })!;

    const { data: model } = await supabase
      .from("models")
      .select("id, code, category_id")
      .eq("id", modelId)
      .single();
    if (!model) fail("That model no longer exists.", "/inv/devices/new");

    const { data: categories, error: categoryError } = await supabase
      .from("categories")
      .select("id, parent_id, code");
    if (categoryError) {
      logServerError("devices.categories", categoryError);
      fail("Could not read the catalog.", "/inv/devices/new");
    }

    const prefix = deviceCodePrefix(
      rootCategoryCode(categories ?? [], model.category_id),
      model.code,
    );
    if (!prefix) {
      fail(
        "Give this model a code (and its category a code) in Catalog, then try again.",
        "/inv/devices/new",
      );
    }

    const { data: last, error: seqError } = await supabase.rpc(
      "next_device_numbers",
      { p_model: modelId, p_count: quantity },
    );
    if (seqError || !last) {
      logServerError("devices.next_device_numbers", seqError);
      fail("Could not allocate device codes. Try again.", "/inv/devices/new");
    }

    const start = Number(last) - quantity + 1;
    const rows = Array.from({ length: quantity }, (_, i) => ({
      model_id: modelId,
      code: generateAssetTag(prefix, start + i),
      location_id: text(formData, "location_id"),
      notes: text(formData, "notes", 1000),
    }));

    let saved = 0;
    for (let i = 0; i < rows.length; i += CHUNK) {
      const { error } = await supabase
        .from("devices")
        .insert(rows.slice(i, i + CHUNK));
      if (error) {
        logServerError("devices.create", error);
        if (saved > 0) {
          revalidatePath("/inv/devices");
          fail(
            `Saved ${saved} of ${quantity} units (up to ${generateAssetTag(
              prefix,
              start + saved - 1,
            )}). The rest failed.`,
            "/inv/devices/new",
          );
        }
        fail("Could not save the devices.", "/inv/devices/new");
      }
      saved += rows.slice(i, i + CHUNK).length;
    }

    revalidatePath("/inv/devices");
    redirect(
      `/inv/devices?added=${quantity}&prefix=${encodeURIComponent(prefix)}`,
    );
  } catch (e) {
    if (e instanceof ValidationError) fail(e.message, "/inv/devices/new");
    throw e;
  }
}

export async function updateDevice(formData: FormData) {
  const supabase = await createServerClient();
  const id = text(formData, "id");
  if (!id) fail("Missing device.");

  const status = text(formData, "status") as AssetStatus | null;
  try {
    const { error } = await supabase
      .from("devices")
      .update({
        serial_number: text(formData, "serial_number", 120),
        location_id: text(formData, "location_id"),
        status:
          status && DEVICE_STATUSES.includes(status) ? status : "available",
        notes: text(formData, "notes", 1000),
      })
      .eq("id", id);
    if (error) {
      logServerError("devices.update", error);
      fail("Could not save the device.", `/inv/devices/${id}`);
    }
  } catch (e) {
    if (e instanceof ValidationError) fail(e.message, `/inv/devices/${id}`);
    throw e;
  }
  revalidatePath("/inv/devices");
  revalidatePath(`/inv/devices/${id}`);
  redirect(`/inv/devices/${id}`);
}

// Retire is a one-click action rather than a status dropdown, so a unit that is
// written off cannot be accidentally marked available again by a save.
export async function retireDevice(formData: FormData) {
  const supabase = await createServerClient();
  const id = text(formData, "id");
  if (!id) return;
  const { error } = await supabase
    .from("devices")
    .update({ status: "retired" })
    .eq("id", id);
  if (error) {
    logServerError("devices.retire", error);
    fail("Could not retire the device.", `/inv/devices/${id}`);
  }
  revalidatePath("/inv/devices");
  revalidatePath(`/inv/devices/${id}`);
  redirect(`/inv/devices/${id}`);
}
