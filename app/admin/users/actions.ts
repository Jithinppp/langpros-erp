"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  createAdminClient,
  authUserStatus,
  findAuthUserByEmail,
  hasAdminAuthConfig,
  isAuthUserDisabled,
  listAuthUsers,
} from "@/lib/admin-users";
import { getProfile } from "@/lib/auth";
import { logServerError } from "@/lib/errors";
import { isAdmin, isRole, ROLE_LABELS, ROLES } from "@/lib/roles";
import type { Profile, Role } from "@/lib/types";
import { ValidationError, email, oneOf, requiredText } from "@/lib/validate";

export type ActionResult = { error?: string; receipt?: string };
export type InviteUserState =
  | {
      error?: string;
      receipt?: string;
      setupUrl?: string;
      email?: string;
    }
  | undefined;
export type SetupLinkResult =
  | { error?: string; setupUrl?: string; email?: string }
  | undefined;

async function requireAdmin(): Promise<Profile | null> {
  const profile = await getProfile();
  return profile && isAdmin(profile.role) ? profile : null;
}

async function resetRedirect(): Promise<string> {
  const store = await headers();
  const host = store.get("x-forwarded-host") ?? store.get("host");
  if (host) {
    const local = host.startsWith("localhost") || host.startsWith("127.");
    const proto =
      store.get("x-forwarded-proto") ?? (local ? "http" : "https");
    return `${proto}://${host}/reset-password`;
  }
  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  return site ? `${site}/reset-password` : "/reset-password";
}

async function activeAdminCount(
  admin: ReturnType<typeof createAdminClient>,
): Promise<number> {
  const [authUsers, profilesResult] = await Promise.all([
    listAuthUsers(),
    admin.from("profiles").select("id").eq("role", "ADMIN"),
  ]);
  if (profilesResult.error) throw profilesResult.error;
  const statusById = new Map(
    authUsers.map((user) => [user.id, authUserStatus(user)]),
  );
  return ((profilesResult.data ?? []) as { id: string }[]).filter(
    (row) => statusById.get(row.id) !== "disabled",
  ).length;
}

export async function inviteUser(
  _prev: InviteUserState,
  formData: FormData,
): Promise<InviteUserState> {
  const actor = await requireAdmin();
  if (!actor) return { error: "Only administrators can invite users." };

  let fullName: string;
  let mail: string;
  let role: Role;
  try {
    fullName = requiredText(formData, "full_name", "Full name", 120);
    mail = email(formData, "email");
    role = oneOf(formData, "role", "Role", ROLES);
  } catch (err) {
    if (err instanceof ValidationError) return { error: err.message };
    throw err;
  }

  if (!hasAdminAuthConfig()) {
    return {
      error:
        "User management is not configured on the server. Set SUPABASE_SERVICE_ROLE_KEY.",
    };
  }

  try {
    const existing = await findAuthUserByEmail(mail);
    if (existing) {
      return {
        error:
          "An account with that email already exists. Use its Setup link or change its role below.",
      };
    }

    const admin = createAdminClient();
    const redirectTo = await resetRedirect();
    let userId: string | null = null;
    let setupUrl: string | undefined;

    const { data: invited, error: inviteError } =
      await admin.auth.admin.inviteUserByEmail(mail, {
        data: { full_name: fullName },
        redirectTo,
      });

    if (!inviteError && invited.user) {
      userId = invited.user.id;
    } else {
      logServerError("admin.users.inviteEmail", inviteError);
      // Fallback: create/retrieve the user and return a copyable setup link
      // instead of failing the whole invite when email delivery is unavailable.
      const existingAfter = await findAuthUserByEmail(mail);
      if (!existingAfter) {
        const { data: generated, error: linkError } =
          await admin.auth.admin.generateLink({
            type: "invite",
            email: mail,
            options: { data: { full_name: fullName }, redirectTo },
          });
        if (
          linkError ||
          !generated?.user ||
          !generated.properties?.action_link
        ) {
          logServerError("admin.users.inviteLink", linkError);
          return {
            error:
              "Could not create that invite. Check the Auth email settings and try again.",
          };
        }
        userId = generated.user.id;
        setupUrl = generated.properties.action_link;
      } else {
        const { data: generated, error: linkError } =
          await admin.auth.admin.generateLink({
            type: "magiclink",
            email: mail,
            options: { redirectTo },
          });
        if (linkError || !generated?.properties?.action_link) {
          logServerError("admin.users.inviteFallbackLink", linkError);
          return {
            error:
              "The invite email could not be sent. Check the Auth email settings and try again.",
          };
        }
        userId = existingAfter.id;
        setupUrl = generated.properties.action_link;
      }
    }

    if (!userId) return { error: "Could not invite that user." };

    const { error: profileError } = await admin.from("profiles").upsert(
      { id: userId, full_name: fullName, role },
      { onConflict: "id" },
    );
    if (profileError) {
      logServerError("admin.users.inviteProfile", profileError);
      return {
        error:
          "The user was invited, but their role could not be saved. Change their role in the list below.",
      };
    }

    revalidatePath("/admin/users");
    if (setupUrl) {
      return {
        receipt: "Setup link created",
        setupUrl,
        email: mail,
      };
    }
    return { receipt: `Invite sent to ${mail}` };
  } catch (err) {
    logServerError("admin.users.invite", err);
    return { error: "Could not invite that user." };
  }
}

export async function updateUserRole(
  userId: string,
  role: Role,
): Promise<ActionResult> {
  const actor = await requireAdmin();
  if (!actor) return { error: "Only administrators can change roles." };
  if (!isRole(role)) return { error: "That is not a valid role." };
  if (userId === actor.id) return { error: "You can't change your own role." };
  if (!hasAdminAuthConfig()) {
    return { error: "User management is not configured on the server." };
  }

  try {
    const admin = createAdminClient();
    const { data: target, error: targetError } = await admin
      .from("profiles")
      .select("id, full_name, role")
      .eq("id", userId)
      .maybeSingle();
    if (targetError || !target) return { error: "User not found." };

    if (target.role === "ADMIN" && role !== "ADMIN") {
      const { data: authData } = await admin.auth.admin.getUserById(userId);
      const disabled = isAuthUserDisabled(authData?.user);
      if (!disabled && (await activeAdminCount(admin)) <= 1) {
        return { error: "Keep at least one active administrator." };
      }
    }

    const { error } = await admin
      .from("profiles")
      .update({ role })
      .eq("id", userId);
    if (error) {
      logServerError("admin.users.updateRole", error);
      return { error: "Could not save that role." };
    }

    revalidatePath("/admin/users");
    const name = target.full_name?.trim() || "User";
    return { receipt: `${name} is now ${ROLE_LABELS[role]}` };
  } catch (err) {
    logServerError("admin.users.updateRole", err);
    return { error: "Could not save that role." };
  }
}

export async function setUserDisabled(
  userId: string,
  disabled: boolean,
): Promise<ActionResult> {
  const actor = await requireAdmin();
  if (!actor) return { error: "Only administrators can change accounts." };
  if (userId === actor.id) {
    return { error: "You can't disable your own account." };
  }
  if (!hasAdminAuthConfig()) {
    return { error: "User management is not configured on the server." };
  }

  try {
    const admin = createAdminClient();
    const { data: target, error: targetError } = await admin
      .from("profiles")
      .select("id, full_name, role")
      .eq("id", userId)
      .maybeSingle();
    if (targetError || !target) return { error: "User not found." };

    if (disabled && target.role === "ADMIN") {
      const { data: authData } = await admin.auth.admin.getUserById(userId);
      if (
        !isAuthUserDisabled(authData?.user) &&
        (await activeAdminCount(admin)) <= 1
      ) {
        return { error: "Keep at least one active administrator." };
      }
    }

    const { error } = await admin.auth.admin.updateUserById(userId, {
      ban_duration: disabled ? "876000h" : "none",
    });
    if (error) {
      logServerError("admin.users.setDisabled", error);
      return { error: "Could not update that account." };
    }

    revalidatePath("/admin/users");
    const name = target.full_name?.trim() || "User";
    return { receipt: disabled ? `${name} disabled` : `${name} reactivated` };
  } catch (err) {
    logServerError("admin.users.setDisabled", err);
    return { error: "Could not update that account." };
  }
}

export async function createSetupLink(
  userId: string,
): Promise<SetupLinkResult> {
  const actor = await requireAdmin();
  if (!actor) return { error: "Only administrators can create setup links." };
  if (!hasAdminAuthConfig()) {
    return { error: "User management is not configured on the server." };
  }

  try {
    const admin = createAdminClient();
    const { data: authData, error: userError } =
      await admin.auth.admin.getUserById(userId);
    const target = authData?.user;
    if (userError || !target?.email) return { error: "User not found." };
    if (isAuthUserDisabled(target)) {
      return { error: "Reactivate this user before creating a setup link." };
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();
    const fullName =
      profile?.full_name ??
      (target.user_metadata?.full_name as string | undefined) ??
      null;
    const { data: generated, error } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: target.email,
      options: {
        redirectTo: await resetRedirect(),
        ...(fullName ? { data: { full_name: fullName } } : {}),
      },
    });
    if (error || !generated?.properties?.action_link) {
      logServerError("admin.users.setupLink", error);
      return { error: "Could not create a setup link." };
    }
    return { setupUrl: generated.properties.action_link, email: target.email };
  } catch (err) {
    logServerError("admin.users.setupLink", err);
    return { error: "Could not create a setup link." };
  }
}
