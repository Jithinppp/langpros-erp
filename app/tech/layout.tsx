import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { isPmInv } from "@/lib/roles";
import RoleShell from "@/components/role-shell";
import SearchBox from "@/components/search-box";
import Nav from "./nav";

export default function TechLayout({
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
