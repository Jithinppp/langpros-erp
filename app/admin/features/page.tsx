import { createServerClient } from "@/lib/supabase/server";
import RoleFeatureMatrix from "@/components/role-feature-matrix";

export default async function AdminFeaturesPage() {
  const supabase = await createServerClient();
  const { data } = await supabase.from("role_features").select("role, feature, enabled");
  const states: Record<string, boolean> = {};
  for (const row of data ?? []) {
    states[`${row.role}:${row.feature}`] = row.enabled;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title mt-1">Access control</h1>
        <p className="muted mt-1">
          Turn features on or off for each role in the web app. Changes apply
          immediately. Administrators always have full access.
        </p>
      </div>
      <RoleFeatureMatrix states={states} />
    </div>
  );
}
