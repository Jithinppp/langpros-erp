import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { homeFor, isAdmin } from "@/lib/roles";
import { getDisabledFeatures } from "@/lib/features.server";
import RoleShell from "@/components/role-shell";
import ShellSearch from "@/components/shell-search";
import Nav from "./nav";

export default async function InvLayout({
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
      search={<ShellSearch className="hidden w-full max-w-sm sm:block" />}
      mobileSearch={
        <ShellSearch
          className="w-full"
          wrapperClassName="px-4 pt-1 pb-2 sm:hidden"
        />
      }
      profileHref="/inv/profile"
      gate={<InvGate>{children}</InvGate>}
    />
  );
}

async function InvGate({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (!profile || (profile.role !== "INV" && !isAdmin(profile.role))) {
    redirect(profile ? homeFor(profile.role) : "/login");
  }
  return children;
}
