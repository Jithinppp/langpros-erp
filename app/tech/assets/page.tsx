import AssetReadOnlyList from "@/components/asset-read-only-list";

export default async function TechAssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; q?: string; page?: string }>;
}) {
  const { kind, q, page } = await searchParams;
  return (
    <AssetReadOnlyList
      basePath="/tech/assets"
      kind={kind}
      q={q}
      page={page}
    />
  );
}
