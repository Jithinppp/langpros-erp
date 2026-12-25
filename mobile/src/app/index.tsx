import { Redirect } from "expo-router";
import { LoadingView, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";

export default function Index() {
  const { loading, session, profile } = useAuth();
  if (loading) {
    return (
      <Screen scroll={false}>
        <LoadingView label="Opening LangPros ERP…" />
      </Screen>
    );
  }
  if (!session) return <Redirect href="/login" />;
  if (!profile) return <Redirect href="/login" />;
  return <Redirect href="/(app)/(tabs)/home" />;
}
