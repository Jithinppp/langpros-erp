import { redirect } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { getProfile } from "@/lib/auth";
import { logout } from "@/app/(auth)/actions";
import { initials } from "@/lib/initials";
import OrgName from "@/components/org-name";
import ReceiptBanner from "@/components/receipt";
import Nav from "./nav";

// The header's gear search, shared by the desktop bar and the phone's
// full-width row — a scan-gun tag pasted here jumps straight to the asset.
function SearchGear({ className }: { className?: string }) {
  return (
    <form action="/tech/assets" className={className}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
      >
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4 4" />
      </svg>
      <input
        type="search"
        name="q"
        placeholder="Search gear"
        aria-label="Search gear"
        className="w-full rounded-xl border border-line bg-white py-2 pr-3 pl-9 text-sm text-ink placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/15 focus:outline-none"
      />
    </form>
  );
}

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
      <aside className="fixed inset-y-0 left-0 hidden w-[248px] flex-col border-r border-line bg-white px-3 py-5 lg:flex">
        <div className="px-2">
          <OrgName />
        </div>
        <div className="mt-7 flex-1">
          <Nav />
        </div>

        <div className="mt-3 pt-3">
          <Link
            href="/tech/profile"
            className="flex items-center gap-2.5 rounded-md px-2 py-2 transition-colors hover:bg-page"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-semibold text-brand">
              {initials(profile.full_name)}
            </span>
            <span className="min-w-0 text-[13px] leading-tight">
              <span className="block truncate font-medium text-ink">
                {profile.full_name ?? "Account"}
              </span>
              <span className="block text-[11px] text-muted">
                {profile.role}
              </span>
            </span>
          </Link>
        </div>
      </aside>

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 border-b border-line bg-white">
          <div className="flex items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="lg:hidden">
              <OrgName />
            </div>

            <SearchGear className="relative hidden w-full max-w-sm sm:block" />

            <form action={logout}>
              <button
                className="btn-small"
                aria-label="Sign out"
                title="Sign out"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="h-4 w-4"
                >
                  <path d="M9.5 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h3" />
                  <path d="m15 8 4 4-4 4" />
                  <path d="M19 12H9.5" />
                </svg>
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </form>
          </div>

          <div className="lg:hidden">
            <div className="px-4 pt-1 pb-2 sm:hidden">
              <SearchGear className="relative w-full" />
            </div>
            <Nav variant="mobile" />
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl px-4 py-8">
          <Suspense fallback={null}>
            <ReceiptBanner />
          </Suspense>
          {children}
        </main>
      </div>
    </div>
  );
}
