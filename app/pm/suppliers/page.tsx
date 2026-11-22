import SuppliersView from "@/components/suppliers-view";

export default async function Page() {
  // PM sees the same list, read-only — supplier writes are INV's.
  return <SuppliersView canManage={false} />;
}
