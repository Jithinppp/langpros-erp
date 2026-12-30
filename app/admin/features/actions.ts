"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { isAdmin } from "@/lib/roles";
import {
  isToggleableRole,
  roleHasFeatureOptions,
  type FeatureKey,
  type ToggleableRole,
} from "@/lib/features";
import { logServerError } from "@/lib/errors";

export async function setRoleFeature(
  role: ToggleableRole,
  feature: FeatureKey,
  enabled: boolean,
): Promise<{ error?: string }> {
  const profile = await getProfile();
  if (!profile || !isAdmin(profile.role)) {
    return { error: "Only administrators can change access." };
  }
  if (!isToggleableRole(role) || !roleHasFeatureOptions(role, feature)) {
    return { error: "That feature is not available for this role." };
  }

  const supabase = await createServerClient();
  const { error } = await supabase.from("role_features").upsert(
    { role, feature, enabled, updated_at: new Date().toISOString() },
    { onConflict: "role,feature" },
  );
  if (error) {
    logServerError("admin.features", error);
    return { error: "Could not save that change." };
  }
  revalidatePath("/admin/features");
  return {};
}
