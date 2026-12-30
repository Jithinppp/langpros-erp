import { cache } from "react";
import { headers } from "next/headers";
import { isRole } from "./roles";
import { FEATURE_KEYS, type FeatureKey } from "./features";
import type { Profile, Role } from "./types";

// The proxy verifies the Supabase JWT locally and stamps the verified
// identity onto request headers, so pages, layouts and server actions read
// the role with zero database calls. The proxy strips any incoming copies of
// these headers first — a browser can never forge them.

export const AUTH_IDENTITY_HEADERS = [
  "x-uid",
  "x-role",
  "x-features-off",
  "x-full-name",
  "x-email",
  "x-created-at",
] as const;

export type AuthContext = {
  uid: string | null;
  role: Role | null;
  fullName: string | null;
  email: string | null;
  createdAt: string | null;
  disabledFeatures: FeatureKey[];
  /** True only when the proxy stamped this request from a verified JWT. */
  fromProxy: boolean;
};

export function parseAuthHeaders(
  get: (name: string) => string | null,
): AuthContext {
  const uid = get("x-uid");
  const roleRaw = get("x-role");
  const role = roleRaw && isRole(roleRaw) ? roleRaw : null;
  const disabledFeatures = (get("x-features-off") ?? "")
    .split(",")
    .map((feature) => feature.trim())
    .filter((feature): feature is FeatureKey =>
      (FEATURE_KEYS as string[]).includes(feature),
    );
  return {
    uid: uid || null,
    role,
    fullName: get("x-full-name") || null,
    email: get("x-email") || null,
    createdAt: get("x-created-at") || null,
    disabledFeatures,
    fromProxy: Boolean(uid),
  };
}

export const getAuthContext = cache(async (): Promise<AuthContext> => {
  const store = await headers();
  return parseAuthHeaders((name) => store.get(name));
});

export function profileFromContext(ctx: AuthContext): Profile | null {
  if (!ctx.fromProxy || !ctx.uid || !ctx.role) return null;
  return {
    id: ctx.uid,
    role: ctx.role,
    full_name: ctx.fullName,
    created_at: ctx.createdAt ?? "",
    updated_at: "",
  };
}
