import { Redirect, Stack } from "expo-router";
import { ErrorBanner, GhostButton, LoadingView, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { RefreshProvider } from "@/lib/refresh";

export default function AppLayout() {
  const { loading, session, profile, signOut } = useAuth();
  if (loading) {
    return (
      <Screen scroll={false}>
        <LoadingView label="Loading your workspace…" />
      </Screen>
    );
  }
  if (!session) return <Redirect href="/login" />;
  if (!profile) {
    return (
      <Screen>
        <ErrorBanner message="Your login works, but no ERP profile was found for this account. Ask an administrator to check your role profile." />
        <GhostButton label="Sign out" onPress={() => void signOut()} />
      </Screen>
    );
  }
  return (
    <RefreshProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.page },
        }}
      />
    </RefreshProvider>
  );
}
