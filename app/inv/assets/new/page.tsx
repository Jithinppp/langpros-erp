import Link from "next/link";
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
  const [categories, locations] = await Promise.all([
    supabase.from("categories").select("*").order("name"),
    supabase.from("locations").select("id, name").order("name"),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/inv/assets" className="link-quiet">
          ← Assets
        </Link>
        <h1 className="page-title mt-2">
          {initialKind === "kit" ? "New kit" : "New asset"}
        </h1>
      </div>

      <div className="card">
        <AssetForm
          action={createAsset}
          categories={categoryOptions(categories.data ?? [])}
          locations={locations.data ?? []}
          submitLabel={initialKind === "kit" ? "Create kit" : "Create asset"}
          initialKind={initialKind}
        />
      </div>
    </div>
  );
}