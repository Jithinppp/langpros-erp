import type { Metadata } from "next";
import Link from "next/link";
import OrgName from "@/components/org-name";
import { getProfile } from "@/lib/auth";
import { homeFor } from "@/lib/roles";

export const metadata: Metadata = { title: "Not found" };

// Every dead end in the app lands here: an unmatched URL anywhere, or a
// record that no longer exists (notFound() from any detail page). The
// layout chain still wraps it, so a signed-in user keeps their shell and
// the button goes straight to their home.
export default async function NotFound() {
  const profile = await getProfile();
  const home = homeFor(profile?.role);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div
        aria-hidden="true"
        className="glow-backdrop pointer-events-none absolute inset-0"
      />
      <div className="relative w-full max-w-md">
        <div className="mb-7 flex justify-center">
          <OrgName />
        </div>

        <div className="card text-center">
          <h1 className="page-title">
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
