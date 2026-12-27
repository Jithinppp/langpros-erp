import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { getProfile } from "@/lib/auth";
import { logout } from "@/app/(auth)/actions";
import { initials } from "@/lib/initials";
import OrgName from "@/components/org-name";
import ReceiptBanner from "@/components/receipt";
import ScrollPreserve from "@/components/scroll-preserve";
import ContentSkeleton from "@/components/content-skeleton";
import { ROLE_LABELS } from "@/lib/roles";
import { Button } from "@/components/ui/button";

// The role shell renders synchronously; only the profile chip and the page
// wait on data. That keeps the sidebar and header on screen during a refresh
// instead of falling back to the root skeleton.
export default function RoleShell({
  nav,
  mobileNav,
  search,
  mobileSearch,
  profileHref,
  gate,
}: {
  nav: ReactNode;
  mobileNav: ReactNode;
  search: ReactNode;
  mobileSearch: ReactNode;
  profileHref: string;
  gate: ReactNode;
}) {
  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-[8px] focus:border focus:border-ink focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-medium"
      >
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[288px] flex-col border-r border-ink bg-white px-2 py-5 lg:flex">
        <div className="px-3">
          <OrgName />
        </div>
        <div className="mt-8 min-h-0 flex-1 overflow-y-auto px-1.5 py-1.5">{nav}</div>

        <div className="mt-3">
          <Suspense fallback={<ProfileSkeleton />}>
            <SidebarProfile href={profileHref} />
          </Suspense>
        </div>
      </aside>

      <div className="relative min-h-screen lg:ml-[288px]">
        <div
          aria-hidden="true"
          className="glow-backdrop pointer-events-none absolute inset-x-0 top-0 h-[420px]"
        />
        <header className="sticky top-0 z-20 border-b border-line bg-page">
          <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            <div className="lg:hidden">
              <OrgName />
            </div>

            {search}

            <form action={logout} className="ml-auto">
              <Button variant="secondary" size="sm"
                
                aria-label="Sign out"
                title="Sign out">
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
              </Button>
            </form>
          </div>

          <div className="lg:hidden">
            {mobileSearch}
            {mobileNav}
          </div>
        </header>

        <main id="main" className="relative mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <Suspense fallback={null}>
            <ReceiptBanner />
            <ScrollPreserve />
          </Suspense>
          <Suspense fallback={<ContentSkeleton />}>{gate}</Suspense>
        </main>
      </div>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="flex items-center gap-2.5 px-2 py-2" aria-hidden="true">
      <span className="h-8 w-8 animate-pulse rounded-full bg-soft" />
      <span className="space-y-1.5">
        <span className="block h-2.5 w-24 animate-pulse rounded bg-soft" />
        <span className="block h-2 w-12 animate-pulse rounded bg-soft" />
      </span>
    </div>
  );
}

async function SidebarProfile({ href }: { href: string }) {
  const profile = await getProfile();
  if (!profile) return null;

  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 rounded-[8px] px-3 py-2 transition-colors hover:bg-brand-soft"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-primary text-xs font-semibold text-white">
        {initials(profile.full_name)}
      </span>
      <span className="min-w-0 text-[13px] leading-[17px]">
        <span className="block truncate font-medium text-ink">
          {profile.full_name ?? "Account"}
        </span>
        <span className="block text-xs leading-4 text-quiet">
          {ROLE_LABELS[profile.role] ?? profile.role}
        </span>
      </span>
    </Link>
  );
}
