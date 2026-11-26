import AssetReadOnlyDetail from "@/components/asset-read-only-detail";

export default async function TechAssetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AssetReadOnlyDetail
      id={id}
      basePath="/tech/assets"
      sectionLabel="Gear"
    />
  );
}
