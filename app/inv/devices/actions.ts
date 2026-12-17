"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { generateAssetTag, rootCategoryCode } from "@/lib/assets";
import { logServerError } from "@/lib/errors";
import { areaPath } from "@/lib/area.server";
import { date, number, text } from "@/lib/validate";
import { purchaseChoice } from "@/lib/purchases";

const CHUNK = 500;

async function fail(
  message: string,
  path = "/inv/devices/new",
  params: Record<string, string> = {},
): Promise<never> {
  const query = new URLSearchParams({ ...params, error: message });
  redirect(await areaPath(`${path}?${query}`));
}

// A code is the category code plus a run of numbers, e.g. REC-00001.
export async function createDevices(formData: FormData) {
  const supabase = await createServerClient();

  const modelId = formData.get("model_id")?.toString().trim();
  const quantity = Number(formData.get("quantity") ?? 1);
  const locationId = text(formData, "location_id", 36);
  const notes = text(formData, "notes", 500);
  // A few units in a batch may carry factory serials: one per line, given to
  // the first units in code order. Most batches leave this empty.
  const serials = (formData.get("serials")?.toString() ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (!modelId) return fail("Pick a model.");
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 5000) {
    return fail("Quantity must be a whole number from 1 to 5000.");
  }
  if (serials.some((serial) => serial.length > 120)) {
    return fail("Each serial must be 120 characters or fewer.");
  }
  if (serials.length > quantity) {
    return fail(
      `That is ${serials.length} serials for only ${quantity} ${quantity === 1 ? "unit" : "units"}.`,
    );
  }

  const { data: model } = await supabase
    .from("models")
    .select("id, category_id, is_numbered")
    .eq("id", modelId)
    .single();
  if (!model) return fail("That model was not found.");
  if (!model.is_numbered) {
    return fail(
      "That model is not tracked as numbered units. Tick it in Catalog first.",
    );
  }

  const { data: categories } = await supabase
    .from("categories")
    .select("id, parent_id, code");
  const prefix = rootCategoryCode(categories ?? [], model.category_id);
  if (!prefix) {
    return fail("Give this model's category a code in Catalog first (e.g. REC).");
  }

  let purchaseId: string | null = null;
  try {
    const existingPurchase = text(formData, "purchase_id", 36);
    let supplierId = text(formData, "purchase_supplier_id", 36);
    const supplierName = text(formData, "purchase_supplier_new", 120);
    if (!existingPurchase && supplierName) {
      const { data: match } = await supabase
        .from("suppliers")
        .select("id")
        .eq("name", supplierName)
        .limit(1);
      if (match && match.length > 0) {
        supplierId = match[0].id as string;
      } else {
        const { data: created, error: supplierError } = await supabase
          .from("suppliers")
          .insert({ name: supplierName })
          .select("id")
          .single();
        if (supplierError || !created) {
          logServerError("devices.createSupplier", supplierError);
          return fail("Could not save the supplier. Nothing was added.");
        }
        supplierId = created.id as string;
      }
    }
    const choice = purchaseChoice({
      existing: existingPurchase,
      supplier_id: supplierId,
      invoice_no: text(formData, "purchase_invoice", 60),
      purchase_date: date(formData, "purchase_date", "Purchase date"),
      total_cost: number(formData, "purchase_cost", "Total cost", { min: 0 }),
    });
    if (choice.kind === "existing") purchaseId = choice.id;
    if (choice.kind === "new") {
      const { data, error } = await supabase
        .from("purchases")
        .insert({
          supplier_id: choice.supplier_id,
          invoice_no: choice.invoice_no,
          purchase_date: choice.purchase_date,
          total_cost: choice.total_cost,
        })
        .select("id")
        .single();
      if (error || !data) {
        logServerError("devices.createPurchase", error);
        return fail("Could not save the purchase. Nothing was added.");
      }
      purchaseId = data.id as string;
    }
  } catch (error) {
    return fail(
      error instanceof Error
        ? error.message
        : "Could not read the purchase details.",
    );
  }

  const { data: numbers, error: seqError } = await supabase.rpc(
    "next_numbered_unit_numbers",
    { p_category: model.category_id, p_count: quantity },
  );
  if (seqError || !Array.isArray(numbers) || numbers.length !== quantity) {
    logServerError("devices.next_device_numbers", seqError);
    return fail("Could not generate codes. Nothing was saved.");
  }

  const rows = (numbers as number[]).map((n, i) => ({
    model_id: model.id,
    code: generateAssetTag(prefix, n),
    location_id: locationId,
    serial_number: serials[i] ?? null,
    notes,
    purchase_id: purchaseId,
  }));

  for (let i = 0; i < rows.length; i += CHUNK) {
    const { error } = await supabase
      .from("numbered_units")
      .insert(rows.slice(i, i + CHUNK));
    if (error) {
      logServerError("devices.create", error);
      revalidatePath("/inv/devices");
      // Retry on the form with the invoice picked, so the retry does not
      // create a second purchase row for the same invoice.
      if (purchaseId) {
        revalidatePath("/inv/devices/new");
        return fail(
          `Saved ${i} of ${quantity} units, then the database refused the rest. Check the list before retrying.`,
          "/inv/devices/new",
          { purchase_id: purchaseId },
        );
      }
      return fail(
        `Saved ${i} of ${quantity} units, then the database refused the rest. Check the list before retrying.`,
        "/inv/devices",
      );
    }
  }

  revalidatePath("/inv/devices");
  const first = rows[0].code;
  const last = rows[rows.length - 1].code;
  redirect(
    await areaPath(
      `/inv/devices?ok=${encodeURIComponent(
        `Added ${quantity} ${quantity === 1 ? "unit" : "units"} · ${first} – ${last}. Print their labels from each unit's page.`,
      )}`,
    ),
  );
}

export async function updateDevice(formData: FormData) {
  const supabase = await createServerClient();
  const id = formData.get("id")?.toString().trim();
  if (!id) return fail("Missing unit id.", "/inv/devices");

  const { error } = await supabase
    .from("numbered_units")
    .update({
      serial_number: text(formData, "serial_number", 120),
      location_id: text(formData, "location_id", 36),
      notes: text(formData, "notes", 500),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .is("deleted_at", null);

  if (error) {
    logServerError("devices.update", error);
    return fail("Could not save the changes.", `/inv/devices/${id}`);
  }

  revalidatePath(`/inv/devices/${id}`);
  revalidatePath("/inv/devices");
  redirect(await areaPath(`/inv/devices/${id}`));
}

export async function setDeviceStatus(formData: FormData) {
  const supabase = await createServerClient();
  const id = formData.get("id")?.toString().trim();
  const status = formData.get("status")?.toString();
  if (!id || (status !== "available" && status !== "retired")) {
    return fail("Unknown status change.", "/inv/devices");
  }

  // A unit on a job is owned by its checkout. Retiring and reinstating it
  // here would make it "available" while it is still out.
  const { count: open } = await supabase
    .from("checkouts")
    .select("id", { head: true, count: "exact" })
    .eq("unit_id", id)
    .is("checked_in_at", null);
  if (open) {
    return fail("Check this unit back in before changing its status.", `/inv/devices/${id}`);
  }

  const { error } = await supabase
    .from("numbered_units")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id)
    .is("deleted_at", null);

  if (error) {
    logServerError("devices.setStatus", error);
    return fail("Could not change the status.", `/inv/devices/${id}`);
  }

  revalidatePath(`/inv/devices/${id}`);
  revalidatePath("/inv/devices");
  redirect(await areaPath(`/inv/devices/${id}`));
}

// Numbered units keep their row (soft delete): delete stamps deleted_at and
// every query filters it out. Codes are never reused, so deleted numbers stay
// gone from the app's point of view.
export async function deleteDevices(formData: FormData) {
  const supabase = await createServerClient();
  const modelId = formData.get("model_id")?.toString().trim() ?? "";
  const listPath = `/inv/devices?model=${encodeURIComponent(modelId)}`;
  const from = formData.get("from")?.toString().trim().toUpperCase() ?? "";
  const to = formData.get("to")?.toString().trim().toUpperCase() ?? "";

  const { data: model } = await supabase
    .from("models")
    .select("id, category_id")
    .eq("id", modelId)
    .single();
  if (!model) return fail("That model was not found.", "/inv/devices");

  const { data: categories } = await supabase
    .from("categories")
    .select("id, parent_id, code");
  const prefix = rootCategoryCode(categories ?? [], model.category_id);
  if (!prefix) return fail("That model's category has no code in Catalog.", listPath);

  const tail = (code: string) => {
    const digits = code.slice(prefix.length + 1);
    return code.startsWith(`${prefix}-`) && /^\d+$/.test(digits)
      ? Number(digits)
      : null;
  };
  const fromN = tail(from);
  const toN = tail(to);
  if (fromN == null || toN == null) {
    return fail(`Codes look like ${prefix}-00001.`, listPath);
  }
  if (fromN > toN) return fail("The first code is after the last code.", listPath);

  // Deleting an out unit hides it from the case check-in that is the only way
  // to close its checkout, which would block the project from completing.
  const { count: out } = await supabase
    .from("numbered_units")
    .select("id", { head: true, count: "exact" })
    .eq("model_id", modelId)
    .gte("code", from)
    .lte("code", to)
    .is("deleted_at", null)
    .eq("status", "checked_out");
  if (out) {
    return fail(
      `${out} ${out === 1 ? "unit is" : "units are"} checked out in that range — check them back in first.`,
      listPath,
    );
  }

  const { count, error } = await supabase
    .from("numbered_units")
    .update({ deleted_at: new Date().toISOString() }, { count: "exact" })
    .eq("model_id", modelId)
    .gte("code", from)
    .lte("code", to)
    .is("deleted_at", null);

  if (error) {
    logServerError("devices.deleteRange", error);
    return fail("Could not delete those units.", listPath);
  }

  revalidatePath("/inv/devices");
  const removed = count ?? 0;
  const message =
    removed === 0
      ? "No units matched that code range — nothing was deleted."
      : `Deleted ${removed.toLocaleString()} ${removed === 1 ? "unit" : "units"}. Their codes are not reused.`;
  redirect(await areaPath(`${listPath}&ok=${encodeURIComponent(message)}`));
}

// A permanent delete goes through the RPC so the archived check and the
// checkout history cleanup live in one place next to the row.
export async function hardDeleteUnit(
  formData: FormData,
): Promise<{ error?: string; receipt?: string }> {
  const supabase = await createServerClient();
  const id = text(formData, "id");
  if (!id) return { error: "Missing unit id." };

  const { error } = await supabase.rpc("hard_delete_numbered_unit", {
    p_unit: id,
  });
  if (error) {
    logServerError("units.hardDelete", error);
    return { error: error.message || "Could not delete the unit." };
  }

  revalidatePath("/inv/devices/archived");
  revalidatePath("/inv/devices");
  return { receipt: "unit" };
}
