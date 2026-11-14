import Link from "next/link";
import { redirect } from "next/navigation";
import { getRole } from "@/lib/auth";
import { logout } from "@/app/(auth)/actions";
import Nav from "./nav";

export default async function InvLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const role = await getRole();
  if (role !== "INV") redirect("/no-access");

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 pt-3">
          <Link href="/inv/dashboard" className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white">
              L
            </span>
            <span className="text-sm font-semibold tracking-tight text-slate-900">
              LangPros ERP
            </span>
          </Link>
          <form action={logout}>
            <button className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900">
              Sign out
            </button>
          </form>
        </div>
        <div className="mx-auto w-full max-w-6xl px-4 pb-2 pt-2">
          <Nav />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {children}
      </main>
    </div>
  );
}
