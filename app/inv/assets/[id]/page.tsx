import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import AssetForm from "../form";
import AssetImages from "./images";
import { updateAsset, deleteAsset } from "../actions";
import type { Asset } from "@/lib/types";

type AssetDetail = Asset & {
  models: { id: string; name: string } | null;
  locations: { id: string; name: string } | null;
};

export default async function AssetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerClient();

  const [asset, models, locations, images] = await Promise.all([
    supabase
      .from("assets")
      .select("*, models(id, name), locations(id, name)")
      .eq("id", id)
      .single(),
    supabase.from("models").select("id, name").order("name"),
    supabase.from("locations").select("id, name").order("name"),
    supabase
      .from("asset_images")
      .select("*")
      .eq("asset_id", id)
      .order("created_at"),
  ]);

  if (!asset.data) notFound();
  const a = asset.data;

  let parentKit: { id: string; asset_tag: string | null; name: string | null } | null =
    null;
  if (a.parent_kit_id) {
    const { data } = await supabase
      .from("assets")
      .select("id, asset_tag, name")
      .eq("id", a.parent_kit_id)
      .single();
    parentKit = data;
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          {a.name ?? a.asset_tag ?? "Asset"}
        </h1>
        <div className="flex gap-3">
          {parentKit && (
            <Link
              href={`/inv/assets/${parentKit.id}`}
              className="text-sm text-slate-500 hover:text-brand"
            >
              In kit: {parentKit.asset_tag ?? parentKit.name}
            </Link>
          )}
          <form action={deleteAsset}>
            <input type="hidden" name="id" value={a.id} />
            <button className="text-sm text-red-600 hover:text-red-700">
              Delete
            </button>
          </form>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-6">
        <AssetForm
          action={updateAsset}
          initial={a}
          models={models.data ?? []}
          locations={locations.data ?? []}
          submitLabel="Save changes"
        />
      </div>

      <AssetImages assetId={a.id} images={images.data ?? []} />
    </div>
  );
}
