import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { logout } from "@/app/(auth)/actions";
import Logo from "@/components/logo";
import Nav from "./nav";

function initials(name: string | null): string {
  if (!name) return "L";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

export default async function InvLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getProfile();
  if (profile?.role !== "INV") redirect("/no-access");

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 hidden w-[248px] flex-col border-r border-slate-200/70 bg-[#f7f7f5] px-4 py-6 lg:flex">
        <div className="px-2">
          <Logo />
        </div>
        <div className="mt-8 flex-1">
          <Nav />
        </div>
        <p className="px-3 text-xs text-slate-400">© 2026 LangPros</p>
      </aside>

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-page/85 backdrop-blur">
          <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            <div className="lg:hidden">
              <Logo />
            </div>

            <form
              action="/inv/assets"
              className="relative hidden w-full max-w-sm sm:block"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              >
                <circle cx="11" cy="11" r="6.5" />
                <path d="m16 16 4 4" />
              </svg>
              <input
                type="search"
                name="q"
                placeholder="Search assets"
                aria-label="Search assets"
                className="w-full rounded-full border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm text-ink placeholder:text-slate-400 focus:border-brand focus:ring-2 focus:ring-brand/15 focus:outline-none"
              />
            </form>

            <div className="flex items-center gap-2 sm:gap-3">
              <div className="flex items-center gap-2.5 rounded-full bg-white py-1.5 pr-3 pl-1.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand">
                  {initials(profile.full_name)}
                </span>
                <span className="hidden text-sm leading-tight sm:block">
                  <span className="block font-medium text-ink">
                    {profile.full_name ?? "Account"}
                  </span>
                  <span className="block text-xs text-slate-400">
                    {profile.role}
                  </span>
                </span>
              </div>
              <form action={logout}>
                <button className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-ink">
                  Sign out
                </button>
              </form>
            </div>
          </div>

          <div className="lg:hidden">
            <Nav variant="mobile" />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
