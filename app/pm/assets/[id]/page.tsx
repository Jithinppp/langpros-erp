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
      purchasesBase="/pm/purchases"
    />
  );
}
