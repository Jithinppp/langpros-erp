import AssetReadOnlyList from "@/components/asset-read-only-list";

// The planner reads the warehouse; only INV changes it.
export default async function PmAssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; q?: string }>;
}) {
  const { kind, q } = await searchParams;
  return (
    <AssetReadOnlyList
      basePath="/pm/assets"
      sectionLabel="Inventory"
      kind={kind}
      q={q}
    />
  );
}
