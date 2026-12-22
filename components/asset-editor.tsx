"use client";

import { useState } from "react";
import { updateAsset } from "@/app/inv/assets/actions";
import AssetForm from "@/app/inv/assets/form";
import type { Asset } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";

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
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="secondary"
        type="button"
        onClick={() => setOpen(true)}
        className="btn-ghost"
      >
        Edit
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        {open && (
          <DialogContent className="w-[min(40rem,calc(100vw-2rem))] sm:max-w-none">
            <DialogTitle className="modal-title">
              Edit {asset.name ?? asset.asset_tag ?? "asset"}
            </DialogTitle>
            <div>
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
                onCancel={() => setOpen(false)}
              />
            </div>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
