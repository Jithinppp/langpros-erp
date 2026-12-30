"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { logServerError } from "@/lib/errors";
import { areaPath } from "@/lib/area.server";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Allowlisted upload types and their fixed storage extensions. The browser's
// MIME string and filename extension are never trusted for the storage path.
const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const DOC_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "text/plain": "txt",
};

async function hasExpectedSignature(file: File, type: string): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const ascii = (from: number, to: number) =>
    String.fromCharCode(...bytes.slice(from, to));
  switch (type) {
    case "application/pdf":
      return ascii(0, 5) === "%PDF-";
    case "image/jpeg":
      return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "image/png":
      return (
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
      );
    case "image/webp":
      return bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP";
    case "image/gif":
      return bytes.length >= 6 && /^GIF8[79]a$/.test(ascii(0, 6));
    case "text/plain":
      return bytes.length > 0 && !bytes.includes(0);
    default:
      return false;
  }
}

export type ImageState = { error?: string } | undefined;

export async function uploadAssetImage(
  _prev: ImageState,
  formData: FormData,
): Promise<ImageState> {
  const supabase = await createServerClient();
  const assetId = String(formData.get("asset_id") ?? "");
  const file = formData.get("file");

  if (!assetId || !UUID_RE.test(assetId) || !(file instanceof File) || file.size === 0) {
    return { error: "Choose a file to upload." };
  }
  const ext = IMAGE_TYPES[file.type];
  if (!ext) {
    return { error: "Upload a JPEG, PNG, WebP or GIF image." };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { error: "Images must be 5 MB or smaller." };
  }
  if (!(await hasExpectedSignature(file, file.type))) {
    return { error: "That file does not look like a valid image." };
  }

  const path = `${assetId}/${crypto.randomUUID()}.${ext}`;

  const { error } = await supabase.storage
    .from("asset-images")
    .upload(path, file);
  if (error) {
    logServerError("images.upload", error);
    return { error: "Upload failed. Try again." };
  }

  const { error: dbErr } = await supabase.from("asset_images").insert({
    asset_id: assetId,
    storage_path: path,
    is_primary: false,
    sort_order: 0,
  });
  if (dbErr) {
    logServerError("images.insert", dbErr);
    return { error: "Could not attach the photo. Try again." };
  }

  revalidatePath(`/inv/assets/${assetId}`);
  return {};
}

export async function deleteAssetImage(formData: FormData) {
  const supabase = await createServerClient();
  const id = String(formData.get("id") ?? "");
  const assetId = String(formData.get("asset_id") ?? "");

  if (id && assetId) {
    // Read the path from the row, never from the form: a posted path could
    // name another asset's photo.
    const { data: image } = await supabase
      .from("asset_images")
      .select("storage_path")
      .eq("id", id)
      .eq("asset_id", assetId)
      .maybeSingle();
    const { error } = await supabase
      .from("asset_images")
      .delete()
      .eq("id", id)
      .eq("asset_id", assetId);
    if (!error && image?.storage_path) {
      await supabase.storage.from("asset-images").remove([image.storage_path]);
    }
  }
  revalidatePath(`/inv/assets/${assetId}`);
  redirect(await areaPath(`/inv/assets/${assetId}?ok=${encodeURIComponent("Photo removed")}`));
}

export async function setPrimaryImage(formData: FormData) {
  const supabase = await createServerClient();
  const id = String(formData.get("id") ?? "");
  const assetId = String(formData.get("asset_id") ?? "");
  const makePrimary = formData.get("make_primary") !== "0";

  if (id && assetId) {
    await supabase
      .from("asset_images")
      .update({ is_primary: false })
      .eq("asset_id", assetId);
    if (makePrimary) {
      await supabase
        .from("asset_images")
        .update({ is_primary: true })
        .eq("id", id)
        .eq("asset_id", assetId);
    }
  }
  revalidatePath(`/inv/assets/${assetId}`);
}

// ---------------------------------------------------------------------------
// Documents: invoices, manuals, test certificates. Files go to the public
// asset-documents bucket under the asset id; the row is the index.
// ---------------------------------------------------------------------------
export async function uploadAssetDocument(formData: FormData) {
  const supabase = await createServerClient();
  const assetId = String(formData.get("asset_id") ?? "");
  const file = formData.get("file");
  const kind = String(formData.get("kind") ?? "other");
  const name = String(formData.get("name") ?? "").trim();

  const back = (message: string, key: "ok" | "error") =>
    areaPath(
      `/inv/assets/${assetId}?${key}=${encodeURIComponent(message)}`,
    );

  if (!assetId || !UUID_RE.test(assetId) || !(file instanceof File) || file.size === 0) {
    redirect(await back("Choose a file to upload.", "error"));
  }
  const ext = DOC_TYPES[file.type];
  if (!ext) {
    redirect(
      await back("Use a PDF, JPEG, PNG, WebP or text file.", "error"),
    );
  }
  if (file.size > 15 * 1024 * 1024) {
    redirect(await back("Documents must be 15 MB or smaller.", "error"));
  }
  if (!(await hasExpectedSignature(file, file.type))) {
    redirect(
      await back("That file does not match its file type.", "error"),
    );
  }

  const path = `${assetId}/${crypto.randomUUID()}.${ext}`;

  const { error } = await supabase.storage
    .from("asset-documents")
    .upload(path, file);
  if (error) {
    logServerError("documents.upload", error);
    redirect(await back("Upload failed. Try again.", "error"));
  }

  const { error: dbErr } = await supabase.from("asset_documents").insert({
    asset_id: assetId,
    name: name || file.name,
    kind: ["invoice", "manual", "certificate"].includes(kind) ? kind : "other",
    storage_path: path,
  });
  if (dbErr) {
    logServerError("documents.insert", dbErr);
    redirect(await back("Could not attach the file. Try again.", "error"));
  }

  revalidatePath(`/inv/assets/${assetId}`);
  redirect(await back("Document added", "ok"));
}

export async function deleteAssetDocument(formData: FormData) {
  const supabase = await createServerClient();
  const id = String(formData.get("id") ?? "");
  const assetId = String(formData.get("asset_id") ?? "");

  if (id && assetId) {
    // Path comes from the row, never the form.
    const { data: doc } = await supabase
      .from("asset_documents")
      .select("storage_path")
      .eq("id", id)
      .eq("asset_id", assetId)
      .maybeSingle();
    const { error } = await supabase
      .from("asset_documents")
      .delete()
      .eq("id", id)
      .eq("asset_id", assetId);
    if (!error && doc?.storage_path) {
      await supabase.storage
        .from("asset-documents")
        .remove([doc.storage_path]);
    }
  }
  revalidatePath(`/inv/assets/${assetId}`);
  redirect(
    await areaPath(
      `/inv/assets/${assetId}?ok=${encodeURIComponent("Document removed")}`,
    ),
  );
}

// ---------------------------------------------------------------------------
// Damage: a written record. The write-off is the same idea but also pulls
// the unit out of circulation.
// ---------------------------------------------------------------------------
export async function reportDamage(formData: FormData) {
  const supabase = await createServerClient();
  const assetId = String(formData.get("asset_id") ?? "");
  const note = String(formData.get("damage_note") ?? "").trim();
  const costRaw = String(formData.get("damage_cost") ?? "").trim();
  const cost = costRaw === "" ? null : Number(costRaw);

  const back = (message: string, key: "ok" | "error") =>
    areaPath(
      `/inv/assets/${assetId}?${key}=${encodeURIComponent(message)}`,
    );

  if (!note) {
    redirect(await back("Describe the damage first.", "error"));
  }
  if (cost != null && (!Number.isFinite(cost) || cost < 0)) {
    redirect(await back("Repair cost must be zero or more.", "error"));
  }

  const { error } = await supabase.from("damage_reports").insert({
    asset_id: assetId,
    note: note.slice(0, 1000),
    cost,
  });
  if (error) {
    logServerError("damage.insert", error);
    redirect(await back("Could not save the damage report.", "error"));
  }

  revalidatePath(`/inv/assets/${assetId}`);
  redirect(await back("Damage logged", "ok"));
}

export async function writeOffAsset(formData: FormData) {
  const supabase = await createServerClient();
  const assetId = String(formData.get("asset_id") ?? "");

  const { count } = await supabase
    .from("checkouts")
    .select("id", { head: true, count: "exact" })
    .eq("asset_id", assetId)
    .is("checked_in_at", null);
  if (count) {
    redirect(
      await areaPath(
        `/inv/assets/${assetId}?error=${encodeURIComponent(
          "That unit is still checked out. Check it in before writing it off.",
        )}`,
      ),
    );
  }

  const { error } = await supabase
    .from("assets")
    .update({ status: "retired" })
    .eq("id", assetId);
  if (error) {
    logServerError("assets.writeOff", error);
    redirect(
      await areaPath(
        `/inv/assets/${assetId}?error=${encodeURIComponent("Could not write it off.")}`,
      ),
    );
  }
  revalidatePath(`/inv/assets/${assetId}`);
  redirect(
    await areaPath(
      `/inv/assets/${assetId}?ok=${encodeURIComponent("Written off")}`,
    ),
  );
}
