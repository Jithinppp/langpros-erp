import SuppliersView from "@/components/suppliers-view";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  // PMs manage suppliers too — who they buy and sub-rent from.
  return (
    <SuppliersView error={error} canManage basePath="/pm/suppliers" />
  );
}
