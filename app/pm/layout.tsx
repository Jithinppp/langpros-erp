import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { homeFor } from "@/lib/roles";
import RoleShell from "@/components/role-shell";
import SearchBox from "@/components/search-box";
import Nav from "./nav";

export default function PmLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleShell
      nav={<Nav />}
      mobileNav={<Nav variant="mobile" />}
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
  if (profile?.role !== "PM") {
    redirect(profile ? homeFor(profile.role) : "/login");
  }
  return children;
}
