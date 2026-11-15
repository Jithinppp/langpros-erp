"use client";

import { useRef, useEffect } from "react";
import { updateAsset } from "@/app/inv/assets/actions";
import AssetForm from "@/app/inv/assets/form";
import { useModalScrollLock } from "@/components/use-modal-scroll-lock";
import type { Asset } from "@/lib/types";

type Option = { id: string; name: string };

export default function AssetEditor({
  asset,
  categories,
  modelCategoryId,
  modelName,
  locations,
}: {
  asset: Asset;
  categories: { id: string; path: string }[];
  modelCategoryId?: string | null;
  modelName?: string | null;
  locations: Option[];
}) {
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
        className="inline-flex min-h-9 items-center rounded-[10px] border border-line bg-white px-3 text-[13px] font-medium text-ink transition-colors hover:bg-page"
      >
        Edit
      </button>

      <dialog
        ref={dialog}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current?.close();
        }}
        className="m-auto max-h-[85vh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-0 text-left whitespace-normal text-ink shadow-[0_16px_48px_rgba(16,17,20,0.16)] backdrop:bg-[#101114]/35"
      >
        <div className="p-5">
          <h2 className="text-[15px] leading-5 font-semibold tracking-[-0.02em]">
            Edit {asset.name ?? asset.asset_tag ?? "asset"}
          </h2>
          <div className="mt-4">
            <AssetForm
              action={updateAsset}
              initial={asset}
              categories={categories}
              modelCategoryId={modelCategoryId}
              modelName={modelName}
              locations={locations}
              submitLabel="Save changes"
            />
          </div>
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="btn-ghost"
            >
              Cancel
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
