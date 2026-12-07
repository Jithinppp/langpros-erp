import Link from "next/link";
import OrgName from "@/components/org-name";
import { getProfile } from "@/lib/auth";
import { homeFor, ROLE_LABELS } from "@/lib/roles";

export default async function NoAccessPage() {
  const profile = await getProfile();
  const home = homeFor(profile?.role);
  const roleLabel = profile ? (ROLE_LABELS[profile.role] ?? profile.role) : null;

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <OrgName />
        </div>

        <div className="card text-center">
          <h1 className="text-xl font-semibold tracking-tight text-ink">
            No access
          </h1>
          <p className="muted mt-2">
            Your account doesn&apos;t have access to this area.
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
