"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";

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

  const ext = file.name.includes(".") ? file.name.split(".").pop() : "bin";
  const path = `${assetId}/${crypto.randomUUID()}.${ext}`;

  const { error } = await supabase.storage
    .from("asset-images")
    .upload(path, file);
  if (error) return { error: error.message };

  const { error: dbErr } = await supabase.from("asset_images").insert({
    asset_id: assetId,
    storage_path: path,
    is_primary: false,
    sort_order: 0,
  });
  if (dbErr) return { error: dbErr.message };

  revalidatePath(`/inv/assets/${assetId}`);
  return {};
}

export async function deleteAssetImage(formData: FormData) {
  const supabase = await createServerClient();
  const id = String(formData.get("id") ?? "");
  const assetId = String(formData.get("asset_id") ?? "");
  const path = String(formData.get("storage_path") ?? "");

  if (id) {
    await supabase.from("asset_images").delete().eq("id", id);
    if (path) await supabase.storage.from("asset-images").remove([path]);
  }
  revalidatePath(`/inv/assets/${assetId}`);
}

export async function setPrimaryImage(formData: FormData) {
  const supabase = await createServerClient();
  const id = String(formData.get("id") ?? "");
  const assetId = String(formData.get("asset_id") ?? "");

  if (id && assetId) {
    await supabase
      .from("asset_images")
      .update({ is_primary: false })
      .eq("asset_id", assetId);
    await supabase
      .from("asset_images")
      .update({ is_primary: true })
      .eq("id", id);
  }
  revalidatePath(`/inv/assets/${assetId}`);
}
