import { useCallback, type ReactNode } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import {
  Card,
  EmptyState,
  PageHeader,
  Screen,
} from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { featureLabel } from "@/lib/features";

// Refreshes role features whenever a screen gains focus, then blocks the
// screen with a clear admin message when the feature is switched off.
export default function FeatureGate({
  feature,
  children,
}: {
  feature: string;
  children: ReactNode;
}) {
  const { isFeatureEnabled, refreshFeatures } = useAuth();
  const router = useRouter();

  useFocusEffect(
    useCallback(() => {
      void refreshFeatures();
    }, [refreshFeatures]),
  );

  if (isFeatureEnabled(feature)) return <>{children}</>;

  const label = featureLabel(feature);
  const goBack = () =>
    router.canGoBack()
      ? router.back()
      : router.replace("/(app)/(tabs)/profile" as never);

  return (
    <Screen>
      <PageHeader title="No access" back onBack={goBack} />
      <Card>
        <EmptyState
          title={`${label} is unavailable`}
          hint={`${label} is turned off for your role. Contact an administrator to enable it.`}
          actionLabel="Go back"
          onAction={goBack}
        />
      </Card>
    </Screen>
  );
}
