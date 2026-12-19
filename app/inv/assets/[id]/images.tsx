"use client";

import { useActionState, useEffect, useRef } from "react";
import Image from "next/image";
import type { AssetImage } from "@/lib/types";
import ConfirmAction from "@/components/confirm-action";
import { useModalScrollLock } from "@/components/use-modal-scroll-lock";
import { TrashIcon } from "@/components/icons";
import {
  uploadAssetImage,
  deleteAssetImage,
  setPrimaryImage,
} from "./actions";
import { Button } from "@/components/ui/button";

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
        <Image
          src={src}
          alt="Asset"
          width={640}
          height={256}
          sizes="(max-width: 640px) 100vw, 33vw"
          className="h-32 w-full object-cover"
        />
      </button>

      <dialog
        ref={dialog}
        aria-label="Photo"
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current?.close();
        }}
        className="m-auto max-w-none overscroll-contain bg-transparent p-0 text-left whitespace-normal backdrop:bg-ink/80"
      >
        <Image
          src={src}
          alt="Asset"
          width={1600}
          height={1200}
          sizes="92vw"
          className="max-h-[85vh] max-w-[92vw] rounded-xl object-contain"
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
                <button className="inline-flex min-h-6 items-center rounded px-1 font-medium text-muted hover:text-brand">
                  {img.is_primary ? "Unset" : "Set cover"}
                </button>
              </form>
              <ConfirmAction
                action={deleteAssetImage}
                hidden={{
                  id: img.id,
                  asset_id: assetId,
                }}
                triggerLabel="Delete image"
                trigger={
                  <TrashIcon />
                }
                triggerClassName="inline-flex h-7 w-7 items-center justify-center rounded-md text-negative transition-colors hover:bg-negative-soft hover:text-negative-dark"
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
        <Button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Uploading…" : "Upload"}
        </Button>
        {state?.error && (
          <span className="text-sm text-negative">{state.error}</span>
        )}
      </form>
    </section>
  );
}
