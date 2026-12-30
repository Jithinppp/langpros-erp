import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { homeFor, isAdmin } from "@/lib/roles";
import { getDisabledFeatures } from "@/lib/features.server";
import RoleShell from "@/components/role-shell";
import SearchBox from "@/components/search-box";
import Nav from "./nav";

export default async function PmLayout({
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
          action="/pm/assets"
          placeholder="Search assets"
          label="Search assets"
          className="hidden w-full max-w-sm sm:block"
        />
      }
      mobileSearch={
        <div className="px-4 pt-1 pb-2 sm:hidden">
          <SearchBox
            action="/pm/assets"
            placeholder="Search assets"
            label="Search assets"
            className="w-full"
          />
        </div>
      }
      profileHref="/pm/profile"
      gate={<PmGate>{children}</PmGate>}
    />
  );
}

async function PmGate({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (!profile || (profile.role !== "PM" && !isAdmin(profile.role))) {
    redirect(profile ? homeFor(profile.role) : "/login");
  }
  return children;
}
