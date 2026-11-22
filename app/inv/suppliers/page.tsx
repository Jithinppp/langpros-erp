import SuppliersView from "@/components/suppliers-view";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return <SuppliersView error={error} canManage />;
}
