import { redirect } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { getProfile } from "@/lib/auth";
import { logout } from "@/app/(auth)/actions";
import OrgName from "@/components/org-name";
import ReceiptBanner from "@/components/receipt";

export default async function TechLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getProfile();
  // The tech's own area; everyone else is sent back to theirs.
  if (profile?.role !== "TECH") {
    redirect(
      profile?.role === "INV"
        ? "/inv/dashboard"
        : profile?.role === "PM"
          ? "/pm"
          : "/no-access",
    );
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3">
          <OrgName />
          <div className="flex items-center gap-3">
            <Link href="/tech" className="text-[13px] font-medium text-muted transition-colors hover:text-brand">
              Projects
            </Link>
            <Link href="/tech/calendar" className="text-[13px] font-medium text-muted transition-colors hover:text-brand">
              Calendar
            </Link>
            <form action={logout}>
              <button className="btn-ghost">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl px-4 py-8">
        <Suspense fallback={null}>
          <ReceiptBanner />
        </Suspense>
        {children}
      </main>
    </div>
  );
}
