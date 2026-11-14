import { cache } from "react";
import { createServerClient } from "@/lib/supabase/server";
import type { Profile, Role } from "@/lib/types";

// Server-only auth helpers. `cache` dedupes within a render pass.

export const getUser = cache(async () => {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();
  return data ?? null;
});

export const getRole = cache(async (): Promise<Role | null> => {
  const profile = await getProfile();
  return profile?.role ?? null;
});
