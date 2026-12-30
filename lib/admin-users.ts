import { createClient, type User } from "@supabase/supabase-js";
import type { Database } from "./types";

// Server-only helpers for the Admin → Users screen. The service-role key must
// never be imported from a Client Component; these functions only run in
// Server Components and Server Actions.

export type AdminUserStatus = "active" | "invited" | "disabled";

export function authUserStatus(
  user: Pick<User, "banned_until" | "email_confirmed_at" | "confirmed_at">,
): AdminUserStatus {
  if (user.banned_until && new Date(user.banned_until).getTime() > Date.now()) {
    return "disabled";
  }
  if (!user.email_confirmed_at && !user.confirmed_at) return "invited";
  return "active";
}

export function isAuthUserDisabled(
  user: Pick<User, "banned_until"> | null | undefined,
): boolean {
  return Boolean(
    user?.banned_until && new Date(user.banned_until).getTime() > Date.now(),
  );
}

export function hasAdminAuthConfig(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase admin access is not configured. Set SUPABASE_SERVICE_ROLE_KEY on the server.",
    );
  }
  return createClient<Database>(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function listAuthUsers(): Promise<User[]> {
  const admin = createAdminClient();
  const users: User[] = [];
  const perPage = 1000;
  // Single-tenant deployments have small staff lists; cap the loop so a bad
  // response cannot page forever.
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < perPage) break;
  }
  return users;
}

export async function findAuthUserByEmail(
  email: string,
): Promise<User | null> {
  const target = email.trim().toLowerCase();
  const users = await listAuthUsers();
  return users.find((user) => user.email?.toLowerCase() === target) ?? null;
}
