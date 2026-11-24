import { getUser, getProfile } from "@/lib/auth";
import { initials } from "@/lib/initials";
import DetailGrid from "@/components/detail-grid";
import ConfirmAction from "@/components/confirm-action";
import { signOutEverywhere } from "@/app/(auth)/actions";
import type { Role } from "@/lib/types";

const ROLE_LABELS: Record<Role, string> = {
  INV: "Inventory manager",
  PM: "Project manager",
  TECH: "Technician",
};

// Rendered by each role's /profile page so the sidebar shell stays
// wherever the user came from.
export default async function ProfileView() {
  const [profile, user] = await Promise.all([getProfile(), getUser()]);

  const rows = [
    { label: "Email", value: user?.email ?? "—" },
    { label: "Role", value: profile ? ROLE_LABELS[profile.role] : "—" },
    {
      label: "Member since",
      value: profile
        ? new Date(profile.created_at).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })
        : "—",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Account</p>
        <h1 className="page-title mt-1">Profile</h1>
      </div>

      <div className="card">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-[15px] font-semibold text-brand">
            {initials(profile?.full_name ?? user?.email ?? null)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[17px] leading-6 font-semibold tracking-[-0.02em] text-ink">
              {profile?.full_name ?? "Account"}
            </p>
            <p className="text-[13px] text-muted">
              {profile ? ROLE_LABELS[profile.role] : "No role"}
            </p>
          </div>
        </div>

        <div className="mt-6 pt-5">
          <DetailGrid rows={rows} />
        </div>
      </div>

      <p className="text-[13px] text-muted">
        Name and role are managed in the database. Ask an administrator to
        change them.
      </p>

      <div className="card">
        <h2 className="card-title mb-2">Sessions</h2>
        <p className="text-[13px] text-muted">
          You can be signed in on several machines at once — the office
          laptop, a phone at the shelf, the tablet in the van. If one is
          lost or borrowed, end every session; each machine can sign
          straight back in.
        </p>
        <div className="mt-4">
          <ConfirmAction
            action={signOutEverywhere}
            hidden={{}}
            trigger="Sign out everywhere"
            triggerClassName="btn-outline-danger"
            title="Sign out on every machine?"
            description="Every session ends immediately — this one included. You can sign back in on any machine."
            confirmLabel="Sign out everywhere"
          />
        </div>
      </div>
    </div>
  );
}
