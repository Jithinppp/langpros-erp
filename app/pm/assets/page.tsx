import AssetReadOnlyList from "@/components/asset-read-only-list";

// The planner reads the warehouse; only INV changes it.
export default async function PmAssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; q?: string; page?: string }>;
}) {
  const { kind, q, page } = await searchParams;
  return (
    <AssetReadOnlyList
      basePath="/pm/assets"
      kind={kind}
      q={q}
      page={page}
    />
  );
}
