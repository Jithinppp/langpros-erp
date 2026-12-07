import InvDashboardPage from "@/app/inv/dashboard/page";
import PmDashboardPage from "@/app/pm/dashboard/page";

// The dedicated PM-INV home: both areas' dashboards in one place.
export default function PmInvDashboardPage() {
  return (
    <div className="space-y-12">
      <InvDashboardPage />
      <PmDashboardPage />
    </div>
  );
}
