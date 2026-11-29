import { createServerClient } from "@/lib/supabase/server";
import { categoryOptions } from "@/lib/categories";
import AssetForm from "../form";
import { createAsset } from "../actions";
import type { AssetKind } from "@/lib/types";

export default async function NewAssetPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string }>;
}) {
  const { kind } = await searchParams;
  const initialKind: AssetKind =
    kind === "kit" ? "kit" : "serialized";
  const supabase = await createServerClient();
  const [categories, locations, suppliers] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order").order("name"),
    supabase.from("locations").select("id, name").order("name"),
    supabase.from("suppliers").select("id, name").order("name"),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">
          {initialKind === "kit" ? "New kit" : "New asset"}
        </h1>
      </div>

      <div className="card">
        <AssetForm
          action={createAsset}
          categories={categoryOptions(categories.data ?? [])}
          locations={locations.data ?? []}
          suppliers={suppliers.data ?? []}
          submitLabel={initialKind === "kit" ? "Create kit" : "Create asset"}
          initialKind={initialKind}
        />
      </div>
    </div>
  );
}