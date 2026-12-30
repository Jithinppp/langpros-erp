import Link from "next/link";
import OrgName from "@/components/org-name";
import { getProfile } from "@/lib/auth";
import { homeFor, ROLE_LABELS } from "@/lib/roles";

export default async function NoAccessPage({
  searchParams,
}: {
  searchParams: Promise<{ feature?: string }>;
}) {
  const { feature } = await searchParams;
  const profile = await getProfile();
  const home = homeFor(profile?.role);
  const roleLabel = profile ? (ROLE_LABELS[profile.role] ?? profile.role) : null;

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
            No access
          </h1>
          <p className="muted mt-2">
            {feature
              ? "That feature is turned off for your role by an administrator."
              : "Your account doesn't have access to this area."}
          </p>
          {profile && (
            <p className="muted mt-2 text-xs">
              Signed in as {profile.full_name ?? "your account"}
              {roleLabel ? ` (${roleLabel})` : ""}.
            </p>
          )}
          <Link href={home} className="btn-primary mt-6">
            {profile ? "Go to my area" : "Back to sign in"}
          </Link>
        </div>
      </div>
    </div>
  );
}
