import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import StatusBadge from "@/components/status-badge";
import AssetForm from "../form";
import AssetImages from "./images";
import { updateAsset, deleteAsset } from "../actions";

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

  let parentKit: {
    id: string;
    asset_tag: string | null;
    name: string | null;
  } | null = null;
  if (a.parent_kit_id) {
    const { data } = await supabase
      .from("assets")
      .select("id, asset_tag, name")
      .eq("id", a.parent_kit_id)
      .single();
    parentKit = data;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/inv/assets" className="link-quiet">
          ← Assets
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="page-title">{a.name ?? a.asset_tag ?? "Asset"}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {a.asset_tag && (
                <span className="badge bg-slate-100 font-mono text-slate-600">
                  {a.asset_tag}
                </span>
              )}
              <span className="badge bg-slate-100 capitalize text-slate-600">
                {a.kind}
              </span>
              <StatusBadge status={a.status} />
              {parentKit && (
                <Link
                  href={`/inv/assets/${parentKit.id}`}
                  className="badge bg-brand-soft text-brand"
                >
                  In kit {parentKit.asset_tag ?? parentKit.name}
                </Link>
              )}
            </div>
          </div>

          <form action={deleteAsset}>
            <input type="hidden" name="id" value={a.id} />
            <button className="rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50">
              Delete asset
            </button>
          </form>
        </div>
      </div>

      <div className="card">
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
