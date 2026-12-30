import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { isAdmin, isPmInv } from "@/lib/roles";
import { getDisabledFeatures } from "@/lib/features.server";
import RoleShell from "@/components/role-shell";
import SearchBox from "@/components/search-box";
import Nav from "./nav";

export default async function TechLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getProfile();
  const disabled = await getDisabledFeatures(profile?.role);
  const admin = isAdmin(profile?.role);
  return (
    <RoleShell
      nav={<Nav disabled={disabled} isAdmin={admin} />}
      mobileNav={<Nav variant="mobile" disabled={disabled} isAdmin={admin} />}
      search={
        <SearchBox
          action="/tech/assets"
          placeholder="Search gear"
          label="Search gear"
          className="hidden w-full max-w-sm sm:block"
        />
      }
      mobileSearch={
        <div className="px-4 pt-1 pb-2 sm:hidden">
          <SearchBox
            action="/tech/assets"
            placeholder="Search gear"
            label="Search gear"
            className="w-full"
          />
        </div>
      }
      profileHref="/tech/profile"
      gate={<TechGate>{children}</TechGate>}
    />
  );
}

async function TechGate({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (
    !profile ||
    (profile.role !== "TECH" &&
      profile.role !== "PM" &&
      !isPmInv(profile.role) &&
      profile.role !== "INV")
  ) {
    redirect("/no-access");
  }
  return children;
}
