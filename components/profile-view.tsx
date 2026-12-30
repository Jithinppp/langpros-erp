import { getUser, getProfile } from "@/lib/auth";
import { initials } from "@/lib/initials";
import DetailGrid from "@/components/detail-grid";
import { formatDate } from "@/lib/when";
import { ROLE_LABELS } from "@/lib/roles";
import ProfileNameEditor from "@/components/profile-name-editor";

// Rendered by each role's /profile page so the sidebar shell stays
// wherever the user came from.
export default async function ProfileView() {
  const [profile, user] = await Promise.all([getProfile(), getUser()]);

    const I = (d: string) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d={d} /></svg>
  );
  const rows = [
    { label: "Email", value: user?.email ?? "—", icon: I("M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zM22 6l-10 7L2 6") },
    { label: "Role", value: profile ? ROLE_LABELS[profile.role] : "—", icon: I("M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z") },
    {
      label: "Member since",
      value: profile ? formatDate(profile.created_at) ?? "—" : "—",
      icon: I("M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"),
    },
  ];

  const displayName = profile?.full_name?.trim() || user?.email || "Account";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="page-title mt-1">Profile</h1>
        <ProfileNameEditor currentName={profile?.full_name ?? ""} />
      </div>

      <div className="card">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-[15px] font-[540] text-brand">
            {initials(profile?.full_name ?? user?.email ?? null)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[17px] leading-6 font-[540] tracking-[-0.02em] text-ink">
              {displayName}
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
        You can change your display name here. Email and role are managed by
        your administrator.
      </p>
    </div>
  );
}
