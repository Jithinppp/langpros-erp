import { cache } from "react";
import { createServerClient } from "@/lib/supabase/server";
import { getAuthContext, profileFromContext } from "@/lib/auth-context";
import type { Profile, Role } from "@/lib/types";

// Server-only auth helpers. `cache` dedupes within a render pass. When the
// proxy stamped this request from a verified JWT, the profile comes from the
// stamped headers — zero database calls; otherwise fall back to reading it.

export const getUser = cache(async () => {
  const ctx = await getAuthContext();
  if (ctx.fromProxy && ctx.uid) {
    return { id: ctx.uid, email: ctx.email } as never;
  }
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export const getProfile = cache(async (): Promise<Profile | null> => {
  const ctx = await getAuthContext();
  const stamped = profileFromContext(ctx);
  if (stamped) return stamped;
  const user = await getUser();
  if (!user) return null;
  const supabase = await createServerClient();
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();
  return data ?? null;
});

export const getRole = cache(async (): Promise<Role | null> => {
  const ctx = await getAuthContext();
  if (ctx.fromProxy && ctx.role) return ctx.role;
  const profile = await getProfile();
  return profile?.role ?? null;
});
