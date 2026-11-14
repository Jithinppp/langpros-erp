import Link from "next/link";
import { redirect } from "next/navigation";
import { getRole } from "@/lib/auth";
import { logout } from "@/app/(auth)/actions";

const navItems = [
  { href: "/inv/dashboard", label: "Dashboard" },
  { href: "/inv/assets", label: "Assets" },
  { href: "/inv/kits", label: "Kits" },
  { href: "/inv/catalog", label: "Catalog" },
  { href: "/inv/locations", label: "Locations" },
  { href: "/inv/maintenance", label: "Maintenance" },
  { href: "/inv/audit", label: "Audit" },
];

export default async function InvLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const role = await getRole();
  if (role !== "INV") redirect("/no-access");

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-6">
            <span className="text-sm font-semibold tracking-tight text-zinc-900">
              LangPros ERP
            </span>
            <nav className="hidden gap-1 sm:flex">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-md px-2.5 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
          <form action={logout}>
            <button
              type="submit"
              className="rounded-md px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {children}
      </main>
    </div>
  );
}
