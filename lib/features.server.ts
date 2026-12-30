import { cache } from "react";
import { createServerClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth-context";
import type { Role } from "@/lib/types";
import { FEATURE_KEYS, type FeatureKey } from "./features";

// Returns the feature keys an admin has turned off for a role. When the
// proxy stamped this request, the answer comes from the stamped headers —
// zero database calls. A missing table/migration or a query error means
// every feature stays on.
export const getDisabledFeatures = cache(
  async (role: Role | null | undefined): Promise<FeatureKey[]> => {
    if (!role || role === "ADMIN") return [];
    const ctx = await getAuthContext();
    if (ctx.fromProxy) return ctx.disabledFeatures;
    const supabase = await createServerClient();
    const { data, error } = await supabase
      .from("role_features")
      .select("feature")
      .eq("role", role)
      .eq("enabled", false);
    if (error) return [];
    return (data ?? [])
      .map((row) => row.feature as FeatureKey)
      .filter((feature) => FEATURE_KEYS.includes(feature));
  },
);
