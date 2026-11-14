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
  const [state, formAction, pending] = useActionState(uploadAssetImage, undefined);

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm p-4">
      <h2 className="mb-3 text-sm font-semibold text-slate-900">Photos</h2>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {images.map((img) => (
          <div key={img.id} className="relative overflow-hidden rounded-md border border-slate-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={publicUrl(img.storage_path)}
              alt="Asset"
              className="h-32 w-full object-cover"
            />
            {img.is_primary && (
              <span className="absolute left-1 top-1 rounded bg-brand/80 px-1.5 py-0.5 text-[10px] text-white">
                Cover
              </span>
            )}
            <div className="flex gap-2 p-1.5 text-xs">
              <form action={setPrimaryImage}>
                <input type="hidden" name="id" value={img.id} />
                <input type="hidden" name="asset_id" value={assetId} />
                <button className="text-slate-600 hover:text-brand">
                  {img.is_primary ? "Unset" : "Set cover"}
                </button>
              </form>
              <form action={deleteAssetImage}>
                <input type="hidden" name="id" value={img.id} />
                <input type="hidden" name="asset_id" value={assetId} />
                <input type="hidden" name="storage_path" value={img.storage_path} />
                <button className="text-red-600 hover:text-red-700">Delete</button>
              </form>
            </div>
          </div>
        ))}
      </div>

      <form action={formAction} className="mt-4 flex items-center gap-3">
        <input type="hidden" name="asset_id" value={assetId} />
        <input
          type="file"
          name="file"
          accept="image/*"
          className="text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {pending ? "Uploading…" : "Upload"}
        </button>
        {state?.error && <span className="text-sm text-red-600">{state.error}</span>}
      </form>
    </section>
  );
}
