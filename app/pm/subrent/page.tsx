import SubrentPage from "@/components/subrent-page";
import { getProfile } from "@/lib/auth";
import { canManageInventory } from "@/lib/roles";

export default async function Page() {
  const profile = await getProfile();
  // PMs add/edit; PRO_INV also has inventory rights, so it can remove too.
  return (
    <SubrentPage
      canDelete={canManageInventory(profile?.role)}
      sectionLabel="Gear"
    />
  );
}
