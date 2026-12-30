import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { homeFor, isAdmin } from "@/lib/roles";
import RoleShell from "@/components/role-shell";
import Nav from "./nav";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getProfile();
  if (!profile || !isAdmin(profile.role)) {
    redirect(profile ? homeFor(profile.role) : "/login");
  }

  return (
    <RoleShell
      nav={<Nav />}
      mobileNav={<Nav variant="mobile" />}
      search={null}
      mobileSearch={null}
      profileHref="/pm-inv/profile"
      gate={children}
    />
  );
}
