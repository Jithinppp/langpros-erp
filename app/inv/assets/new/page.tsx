import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { categoryOptions } from "@/lib/categories";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import AssetForm from "../form";
import { createAsset } from "../actions";
import type { AssetKind, Category } from "@/lib/types";

export default async function NewAssetPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string }>;
}) {
  const { kind } = await searchParams;
  const area = await areaBase();
  const initialKind: AssetKind =
    kind === "kit" ? "kit" : "serialized";
  const supabase = await createServerClient();
  const [categories, locations, suppliers] = await Promise.all([
    fetchAllRows<Category>((from, to) =>
      supabase
        .from("categories")
        .select("*")
        .order("sort_order")
        .order("name")
        .order("id")
        .range(from, to),
    ),
    fetchAllRows<{ id: string; name: string }>((from, to) =>
      supabase
        .from("locations")
        .select("id, name")
        .order("name")
        .order("id")
        .range(from, to),
    ),
    fetchAllRows<{ id: string; name: string }>((from, to) =>
      supabase
        .from("suppliers")
        .select("id, name")
        .order("name")
        .order("id")
        .range(from, to),
    ),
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
          cancelHref={areaHref("/inv/assets", area)}
          initialKind={initialKind}
        />
      </div>
    </div>
  );
}