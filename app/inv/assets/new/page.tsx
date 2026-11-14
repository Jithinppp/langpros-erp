import { createServerClient } from "@/lib/supabase/server";
import AssetForm from "../form";
import { createAsset } from "../actions";

export default async function NewAssetPage() {
  const supabase = await createServerClient();
  const [models, locations] = await Promise.all([
    supabase.from("models").select("id, name").order("name"),
    supabase.from("locations").select("id, name").order("name"),
  ]);

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
        New asset
      </h1>
      <div className="rounded-xl border border-zinc-200 bg-white p-6">
        <AssetForm
          action={createAsset}
          models={models.data ?? []}
          locations={locations.data ?? []}
          submitLabel="Create asset"
        />
      </div>
    </div>
  );
}
