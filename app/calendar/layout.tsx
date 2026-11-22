import { redirect } from "next/navigation";
import Link from "next/link";
import { getProfile } from "@/lib/auth";
import { logout } from "@/app/(auth)/actions";
import OrgName from "@/components/org-name";

export default async function CalendarLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getProfile();
  // The one shared page: every role may look, nobody else.
  if (
    profile?.role !== "INV" &&
    profile?.role !== "PM" &&
    profile?.role !== "TECH"
  ) {
    redirect("/no-access");
  }

  const home =
    profile?.role === "INV"
      ? "/inv/dashboard"
      : profile?.role === "PM"
        ? "/pm"
        : "/tech";

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <OrgName />
          <div className="flex items-center gap-3">
            <Link
              href={home}
              className="text-[13px] font-medium text-muted transition-colors hover:text-brand"
            >
              My area
            </Link>
            <form action={logout}>
              <button className="btn-ghost">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        {children}
      </main>
    </div>
  );
}
