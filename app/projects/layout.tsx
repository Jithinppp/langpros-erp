import { redirect } from "next/navigation";
import Link from "next/link";
import { getProfile } from "@/lib/auth";
import { homeFor, isAdmin, isPmInv } from "@/lib/roles";
import { logout } from "@/app/(auth)/actions";
import OrgName from "@/components/org-name";
import { Button } from "@/components/ui/button";

export default async function ProjectLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getProfile();
  // The one project view every role may open: the calendar links here.
  if (
    profile?.role !== "INV" &&
    profile?.role !== "PM" &&
    !isPmInv(profile?.role) &&
    !isAdmin(profile?.role) &&
    profile?.role !== "TECH"
  ) {
    redirect("/no-access");
  }

  const home = homeFor(profile?.role);

  return (
    <div className="relative min-h-screen">
      <header className="sticky top-0 z-20 bg-page">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <OrgName />
          <div className="flex items-center gap-2">
            <Link
              href="/inv/calendar"
              className="btn-small"
            >
              Calendar
            </Link>
            <Link href={home} className="btn-small">
              My area
            </Link>
            <form action={logout}>
              <Button variant="secondary">Sign out</Button>
            </form>
          </div>
        </div>
      </header>
      <div
        aria-hidden="true"
        className="glow-backdrop pointer-events-none absolute inset-x-0 top-0 h-[420px]"
      />
      <main className="relative mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">
        {children}
      </main>
    </div>
  );
}
