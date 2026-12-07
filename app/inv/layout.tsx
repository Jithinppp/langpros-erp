import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { homeFor } from "@/lib/roles";
import RoleShell from "@/components/role-shell";
import ShellSearch from "@/components/shell-search";
import Nav from "./nav";

export default function InvLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleShell
      nav={<Nav />}
      mobileNav={<Nav variant="mobile" />}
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
  if (profile?.role !== "INV") {
    redirect(profile ? homeFor(profile.role) : "/login");
  }
  return children;
}
