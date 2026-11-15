"use client";

import { useActionState } from "react";
import type { AssetImage } from "@/lib/types";
import {
  uploadAssetImage,
  deleteAssetImage,
  setPrimaryImage,
} from "./actions";

function publicUrl(path: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/asset-images/${path}`;
}

export default function AssetImages({
  assetId,
  images,
}: {
  assetId: string;
  images: AssetImage[];
}) {
  const [state, formAction, pending] = useActionState(
    uploadAssetImage,
    undefined,
  );

  return (
    <section className="card">
      <h2 className="card-title mb-4">Photos</h2>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {images.map((img) => (
          <div
            key={img.id}
            className="relative overflow-hidden rounded-2xl bg-slate-100"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={publicUrl(img.storage_path)}
              alt="Asset"
              className="h-32 w-full object-cover"
            />
            {img.is_primary && (
              <span className="absolute top-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-ink">
                Cover
              </span>
            )}
            <div className="flex gap-3 bg-white/90 px-3 py-2 text-xs">
              <form action={setPrimaryImage}>
                <input type="hidden" name="id" value={img.id} />
                <input type="hidden" name="asset_id" value={assetId} />
                <button className="font-medium text-slate-600 hover:text-brand">
                  {img.is_primary ? "Unset" : "Set cover"}
                </button>
              </form>
              <form action={deleteAssetImage}>
                <input type="hidden" name="id" value={img.id} />
                <input type="hidden" name="asset_id" value={assetId} />
                <input
                  type="hidden"
                  name="storage_path"
                  value={img.storage_path}
                />
                <button className="font-medium text-red-600 hover:text-red-700">
                  Delete
                </button>
              </form>
            </div>
          </div>
        ))}

        {images.length === 0 && (
          <p className="muted col-span-full py-4">No photos yet.</p>
        )}
      </div>

      <form
        action={formAction}
        className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5"
      >
        <input type="hidden" name="asset_id" value={assetId} />
        <input
          type="file"
          name="file"
          accept="image/*"
          className="text-sm text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700"
        />
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Uploading…" : "Upload"}
        </button>
        {state?.error && (
          <span className="text-sm text-red-600">{state.error}</span>
        )}
      </form>
    </section>
  );
}
