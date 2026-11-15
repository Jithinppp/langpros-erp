import { getUser, getProfile } from "@/lib/auth";
import { initials } from "@/lib/initials";
import type { Role } from "@/lib/types";

const ROLE_LABELS: Record<Role, string> = {
  INV: "Inventory manager",
  PM: "Project manager",
  TECH: "Technician",
};

export default async function ProfilePage() {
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

        <dl className="mt-6 row-divide border-t border-line">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-baseline justify-between gap-6 py-3"
            >
              <dt className="text-[13px] text-muted">{row.label}</dt>
              <dd className="truncate text-[13px] font-medium text-ink">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <p className="text-[13px] text-muted">
        Name and role are managed in the database. Ask an administrator to
        change them.
      </p>
    </div>
  );
}
