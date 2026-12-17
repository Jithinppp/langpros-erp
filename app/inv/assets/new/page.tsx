import { createServerClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { categoryOptions } from "@/lib/categories";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { purchaseLine } from "@/lib/purchases";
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
  const [categories, locations, suppliers, purchases] = await Promise.all([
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
        .is("deleted_at", null)
        .order("name")
        .order("id")
        .range(from, to),
    ),
    supabase
      .from("purchases")
      .select("id, invoice_no, purchase_date, suppliers(name)")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const purchaseOptions = ((purchases.data ?? []) as unknown as {
    id: string;
    invoice_no: string | null;
    purchase_date: string | null;
    suppliers: { name: string | null } | null;
  }[]).map((purchase) => ({
    id: purchase.id,
    label: purchaseLine({
      invoice_no: purchase.invoice_no,
      supplier_name: purchase.suppliers?.name ?? null,
      purchase_date: purchase.purchase_date,
    }),
  }));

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
          purchases={purchaseOptions}
          submitLabel={initialKind === "kit" ? "Create kit" : "Create asset"}
          cancelHref={areaHref("/inv/assets", area)}
          initialKind={initialKind}
        />
      </div>
    </div>
  );
}