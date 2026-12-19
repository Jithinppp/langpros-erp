"use client";

import { useRef, useEffect } from "react";
import { updateAsset } from "@/app/inv/assets/actions";
import AssetForm from "@/app/inv/assets/form";
import { useModalScrollLock } from "@/components/use-modal-scroll-lock";
import type { Asset } from "@/lib/types";
import { Button } from "@/components/ui/button";

type Option = { id: string; name: string };

export default function AssetEditor({
  asset,
  categories,
  modelCategoryId,
  modelName,
  locations,
  suppliers,
  purchases,
}: {
  asset: Asset;
  categories: { id: string; path: string }[];
  modelCategoryId?: string | null;
  modelName?: string | null;
  locations: Option[];
  suppliers: Option[];
  purchases: { id: string; label: string }[];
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
      <Button variant="secondary"
        type="button"
        onClick={() => {
          lock();
          dialog.current?.showModal();
        }}
        className="btn-ghost"
      >
        Edit
      </Button>

      <dialog
        ref={dialog}
        aria-label="Asset details"
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current?.close();
        }}
        className="m-auto max-h-[85vh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-[28px] bg-white p-0 text-left whitespace-normal text-ink shadow-[0_12px_40px_rgba(0,0,0,0.12)] backdrop:bg-ink/35"
      >
        <div className="p-5">
          <h2 className="card-title">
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
              suppliers={suppliers}
              purchases={purchases}
              submitLabel="Save changes"
              onCancel={() => dialog.current?.close()}
            />
          </div>
        </div>
      </dialog>
    </>
  );
}
