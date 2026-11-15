import Link from "next/link";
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
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/inv/assets" className="link-quiet">
          ← Assets
        </Link>
        <h1 className="page-title mt-2">New asset</h1>
      </div>

      <div className="card">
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
