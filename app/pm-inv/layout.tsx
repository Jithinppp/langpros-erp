import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { homeFor, isAdmin, isPmInv } from "@/lib/roles";
import { getDisabledFeatures } from "@/lib/features.server";
import RoleShell from "@/components/role-shell";
import ShellSearch from "@/components/shell-search";
import Nav from "./nav";

export default async function PmInvLayout({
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
        <ShellSearch
          action="/pm-inv/assets"
          className="hidden w-full max-w-sm sm:block"
        />
      }
      mobileSearch={
        <ShellSearch
          action="/pm-inv/assets"
          className="w-full"
          wrapperClassName="px-4 pt-1 pb-2 sm:hidden"
        />
      }
      profileHref="/pm-inv/profile"
      gate={<PmInvGate>{children}</PmInvGate>}
    />
  );
}

async function PmInvGate({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (!profile || (!isPmInv(profile.role) && !isAdmin(profile.role))) {
    redirect(profile ? homeFor(profile.role) : "/login");
  }
  return children;
}
