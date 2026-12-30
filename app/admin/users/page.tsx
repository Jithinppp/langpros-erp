import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createServerClient } from "@/lib/supabase/server";
import {
  authUserStatus,
  hasAdminAuthConfig,
  listAuthUsers,
  type AdminUserStatus,
} from "@/lib/admin-users";
import { getProfile } from "@/lib/auth";
import { isAdmin, ROLE_LABELS } from "@/lib/roles";
import { logServerError } from "@/lib/errors";
import { formatWhen } from "@/lib/when";
import type { Role } from "@/lib/types";
import { AddModal } from "@/components/entity-modal";
import InviteUserForm from "@/components/invite-user-form";
import AdminUserRole from "@/components/admin-user-role";
import AdminUserActions from "@/components/admin-user-actions";
import { PlusIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";

const STATUS_LABELS: Record<AdminUserStatus, string> = {
  active: "Active",
  invited: "Invited",
  disabled: "Disabled",
};

const STATUS_CLASSES: Record<AdminUserStatus, string> = {
  active: "bg-positive-soft text-positive",
  invited: "bg-info-soft text-info",
  disabled: "bg-negative-soft text-negative",
};

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: AdminUserStatus;
  lastSignIn: string | null;
  isSelf: boolean;
};

export default async function AdminUsersPage() {
  const actor = await getProfile();
  if (!actor || !isAdmin(actor.role)) redirect("/login");

  const supabase = await createServerClient();
  const { data: profileRows, error: profilesError } = await supabase
    .from("profiles")
    .select("id, full_name, role");

  let authUsers: User[] = [];
  let loadError: string | null = null;
  if (profilesError) {
    logServerError("admin.users.profiles", profilesError);
    loadError = "Could not load user profiles.";
  } else if (!hasAdminAuthConfig()) {
    loadError =
      "User management is not configured on the server. Set SUPABASE_SERVICE_ROLE_KEY and redeploy.";
  } else {
    try {
      authUsers = await listAuthUsers();
    } catch (err) {
      logServerError("admin.users.list", err);
      loadError = "Could not load user accounts from Supabase Auth.";
    }
  }

  const profileById = new Map(
    (
      (profileRows ?? []) as {
        id: string;
        full_name: string | null;
        role: Role;
      }[]
    ).map((row) => [row.id, row]),
  );
  const rows: UserRow[] = authUsers
    .map((user) => {
      const profile = profileById.get(user.id);
      const metaName =
        typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name.trim()
          : "";
      return {
        id: user.id,
        name:
          profile?.full_name?.trim() ||
          metaName ||
          user.email?.split("@")[0] ||
          "User",
        email: user.email ?? "—",
        role: profile?.role ?? "TECH",
        status: authUserStatus(user),
        lastSignIn: user.last_sign_in_at ?? null,
        isSelf: user.id === actor.id,
      };
    })
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name) || a.email.localeCompare(b.email),
    );

  const counts = rows.reduce<Record<AdminUserStatus, number>>(
    (acc, row) => {
      acc[row.status] += 1;
      return acc;
    },
    { active: 0, invited: 0, disabled: 0 },
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title mt-1">Users</h1>
          <p className="muted mt-1">
            {rows.length} {rows.length === 1 ? "user" : "users"}
            {counts.active > 0 ? ` · ${counts.active} active` : ""}
            {counts.invited > 0 ? ` · ${counts.invited} invited` : ""}
            {counts.disabled > 0 ? ` · ${counts.disabled} disabled` : ""}
          </p>
        </div>
        <AddModal
          title="Invite user"
          trigger={
            <span className="btn-primary">
              <PlusIcon /> Invite user
            </span>
          }
        >
          <InviteUserForm />
        </AddModal>
      </div>

      {loadError && (
        <p
          role="alert"
          className="rounded-lg border border-negative/15 bg-negative-soft px-4 py-3 text-sm text-negative"
        >
          {loadError}
        </p>
      )}

      {!loadError && rows.length === 0 ? (
        <div className="card">
          <p className="muted">No users yet.</p>
        </div>
      ) : !loadError ? (
        <section className="card">
          <div className="overflow-x-auto">
            <Table className="w-full min-w-[760px] text-sm">
              <TableHeader className="border-b border-line">
                <TableRow>
                  <TableHead className="th">User</TableHead>
                  <TableHead className="th">Role</TableHead>
                  <TableHead className="th">Status</TableHead>
                  <TableHead className="th">Last sign-in</TableHead>
                  <TableHead className="th text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="row-divide">
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="td">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-ink">{row.name}</span>
                        {row.isSelf && (
                          <Badge
                            variant="secondary"
                            className="badge bg-page text-muted"
                          >
                            you
                          </Badge>
                        )}
                      </div>
                      <span className="mt-0.5 block text-xs text-muted">
                        {row.email}
                      </span>
                    </TableCell>
                    <TableCell className="td">
                      {row.isSelf ? (
                        <span className="text-sm text-ink">
                          {ROLE_LABELS[row.role]}
                        </span>
                      ) : (
                        <AdminUserRole userId={row.id} role={row.role} />
                      )}
                    </TableCell>
                    <TableCell className="td">
                      <Badge
                        variant="secondary"
                        className={`badge ${STATUS_CLASSES[row.status]}`}
                      >
                        {STATUS_LABELS[row.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="td whitespace-nowrap text-muted">
                      {formatWhen(row.lastSignIn) ?? "—"}
                    </TableCell>
                    <TableCell className="td">
                      <AdminUserActions
                        userId={row.id}
                        name={row.name}
                        email={row.email}
                        disabled={row.status === "disabled"}
                        isSelf={row.isSelf}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
