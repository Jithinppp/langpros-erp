import SuppliersView from "@/components/suppliers-view";

export default async function Page() {
  // PMs manage suppliers too — who they buy and sub-rent from.
  return (
    <SuppliersView canManage basePath="/pm/suppliers" />
  );
}
