import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { homeFor, isPmInv } from "@/lib/roles";
import RoleShell from "@/components/role-shell";
import ShellSearch from "@/components/shell-search";
import Nav from "./nav";

export default function PmInvLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleShell
      nav={<Nav />}
      mobileNav={<Nav variant="mobile" />}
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
  if (!profile || !isPmInv(profile.role)) {
    redirect(profile ? homeFor(profile.role) : "/login");
  }
  return children;
}
