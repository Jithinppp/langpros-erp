import type { Metadata } from "next";
import Link from "next/link";
import OrgName from "@/components/org-name";
import { getProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Not found" };

// Every dead end in the app lands here: an unmatched URL anywhere, or a
// record that no longer exists (notFound() from any detail page). The
// layout chain still wraps it, so a signed-in user keeps their shell and
// the button goes straight to their home.
export default async function NotFound() {
  const profile = await getProfile();
  const home =
    profile?.role === "INV"
      ? "/inv/dashboard"
      : profile?.role === "PM"
        ? "/pm"
        : profile?.role === "PM-INV"
          ? "/pm-inv"
          : profile?.role === "TECH"
            ? "/tech"
            : "/login";

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <OrgName />
        </div>

        <div className="card text-center">
          <h1 className="text-xl font-semibold tracking-tight text-ink">
            Page not found
          </h1>
          <p className="muted mt-2">
            The page you&apos;re looking for doesn&apos;t exist or was moved.
          </p>
          <Link href={home} className="btn-primary mt-6">
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
