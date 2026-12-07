import { redirect } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { getProfile } from "@/lib/auth";
import { canManageProjects, homeFor, ROLE_LABELS } from "@/lib/roles";
import { logout } from "@/app/(auth)/actions";
import { initials } from "@/lib/initials";
import OrgName from "@/components/org-name";
import ReceiptBanner from "@/components/receipt";
import ScrollPreserve from "@/components/scroll-preserve";
import SearchBox from "@/components/search-box";
import Nav from "./nav";
import PmInvNav from "@/components/pm-inv-nav";

export default async function PmLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getProfile();
  // The PM's own area; everyone else is sent back to theirs.
  if (!profile || !canManageProjects(profile.role)) {
    redirect(profile ? homeFor(profile.role) : "/login");
  }
  // A PM-INV searches the full inventory page, not the read-only planner one.
  const assetSearch = profile.role === "PM_INV" ? "/inv/assets" : "/pm/assets";

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 hidden w-[248px] flex-col border-r border-line bg-white px-3 py-5 lg:flex">
        <div className="px-2">
          <OrgName />
        </div>
        <div className="mt-7 min-h-0 flex-1 overflow-y-auto">
          {profile.role === "PM_INV" ? <PmInvNav /> : <Nav />}
        </div>

        <div className="mt-3 pt-3">
          <Link
            href="/pm/profile"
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
                {ROLE_LABELS[profile.role]}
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
            <SearchBox
              action={assetSearch}
              placeholder="Search assets"
              label="Search assets"
              className="hidden w-full max-w-sm sm:block"
            />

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
              <SearchBox
                action={assetSearch}
                placeholder="Search assets"
                label="Search assets"
                className="w-full"
              />
            </div>
            {profile.role === "PM_INV" ? (
              <PmInvNav variant="mobile" />
            ) : (
              <Nav variant="mobile" />
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <Suspense fallback={null}>
            <ReceiptBanner />
            <ScrollPreserve />
          </Suspense>
          {children}
        </main>
      </div>
    </div>
  );
}
