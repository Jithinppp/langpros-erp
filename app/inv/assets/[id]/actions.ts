"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { logServerError } from "@/lib/errors";
import { areaPath } from "@/lib/area.server";

export type ImageState = { error?: string } | undefined;

export async function uploadAssetImage(
  _prev: ImageState,
  formData: FormData,
): Promise<ImageState> {
  const supabase = await createServerClient();
  const assetId = String(formData.get("asset_id") ?? "");
  const file = formData.get("file");

  if (!assetId || !(file instanceof File) || file.size === 0) {
    return { error: "Choose a file to upload." };
  }
  if (!file.type.startsWith("image/")) {
    return { error: "Only image files can be uploaded." };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { error: "Images must be 5 MB or smaller." };
  }

  const ext = file.name.includes(".") ? file.name.split(".").pop() : "bin";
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
