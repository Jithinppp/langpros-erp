import AssetReadOnlyDetail from "@/components/asset-read-only-detail";

export default async function PmAssetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AssetReadOnlyDetail
      id={id}
      basePath="/pm/assets"
      sectionLabel="Inventory"
      purchasesBase="/pm/purchases"
    />
  );
}
