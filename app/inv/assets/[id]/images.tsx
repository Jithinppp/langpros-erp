"use client";

import { useActionState, useEffect, useRef } from "react";
import type { AssetImage } from "@/lib/types";
import ConfirmAction from "@/components/confirm-action";
import { useModalScrollLock } from "@/components/use-modal-scroll-lock";
import {
  uploadAssetImage,
  deleteAssetImage,
  setPrimaryImage,
} from "./actions";

function publicUrl(path: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/asset-images/${path}`;
}

function PhotoZoom({ src }: { src: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { lock, unlock } = useModalScrollLock();

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    el.addEventListener("close", unlock);
    return () => el.removeEventListener("close", unlock);
  }, [unlock]);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          lock();
          dialog.current?.showModal();
        }}
        aria-label="View photo full size"
        className="block w-full cursor-zoom-in"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="Asset" className="h-32 w-full object-cover" />
      </button>

      <dialog
        ref={dialog}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current?.close();
        }}
        className="m-auto max-w-none overscroll-contain bg-transparent p-0 text-left whitespace-normal backdrop:bg-[#101114]/80"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt="Asset"
          className="max-h-[85vh] max-w-[92vw] rounded-xl"
        />
      </dialog>
    </>
  );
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
            className="relative overflow-hidden rounded-lg border border-line bg-soft"
          >
            <PhotoZoom src={publicUrl(img.storage_path)} />
            {img.is_primary && (
              <span className="absolute top-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-ink">
                Cover
              </span>
            )}
            <div className="flex gap-3 bg-white/90 px-3 py-2 text-xs">
              <form action={setPrimaryImage}>
                <input type="hidden" name="id" value={img.id} />
                <input type="hidden" name="asset_id" value={assetId} />
                <input
                  type="hidden"
                  name="make_primary"
                  value={img.is_primary ? "0" : "1"}
                />
                <button className="font-medium text-muted hover:text-brand">
                  {img.is_primary ? "Unset" : "Set cover"}
                </button>
              </form>
              <ConfirmAction
                action={deleteAssetImage}
                hidden={{
                  id: img.id,
                  asset_id: assetId,
                  storage_path: img.storage_path,
                }}
                trigger={
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4">
                    <path d="M3 6h18" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <path d="M10 11v6" />
                    <path d="M14 11v6" />
                  </svg>
                }
                triggerClassName="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#d92d20] transition-colors hover:bg-red-50 hover:text-[#b42318]"
                title="Delete this photo?"
                description="The photo is removed from the asset and from storage. This cannot be undone."
              />
            </div>
          </div>
        ))}

        {images.length === 0 && (
          <p className="muted col-span-full py-4">No photos yet.</p>
        )}
      </div>

      <form
        action={formAction}
        className="mt-5 flex flex-wrap items-center gap-3 pt-5"
      >
        <input type="hidden" name="asset_id" value={assetId} />
        <input
          type="file"
          name="file"
          accept="image/*"
          className="text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-soft file:px-3 file:py-2 file:text-xs file:font-semibold file:text-ink"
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
