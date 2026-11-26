import AssetReadOnlyList from "@/components/asset-read-only-list";

export default async function TechAssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; q?: string }>;
}) {
  const { kind, q } = await searchParams;
  return (
    <AssetReadOnlyList
      basePath="/tech/assets"
      sectionLabel="Gear"
      kind={kind}
      q={q}
    />
  );
}
