import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorBanner, Field, LoadingView, OfflineBanner, PrimaryButton } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useOnline } from "@/lib/network";
import { colors, radius, shadow, spacing } from "@/lib/theme";

export default function LoginScreen() {
  const { signIn, loading, session, profile, configured } = useAuth();
  const online = useOnline();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingView label="Opening LangPros ERP…" />
      </SafeAreaView>
    );
  }
  if (session && profile) return <Redirect href="/(app)/(tabs)/home" />;

  async function submit() {
    if (!online) {
      setError("You're offline. Connect to the internet to sign in.");
      return;
    }
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await signIn(email, password);
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    router.replace("/(app)/(tabs)/home");
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.content}>
          <View style={styles.brand}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>LP</Text>
            </View>
            <Text style={styles.title}>LangPros ERP</Text>
            <Text style={styles.subtitle}>
              Inventory, projects and field gear in one place.
            </Text>
          </View>

          {!online && <OfflineBanner />}
          {!configured && (
            <ErrorBanner message="Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to mobile/.env.local (copy from .env.example)." />
          )}
          {error && <ErrorBanner message={error} />}

          <View style={styles.card}>
            <View>
              <Text style={styles.cardTitle}>Welcome back</Text>
              <Text style={styles.cardSubtitle}>
                Sign in with your LangPros account.
              </Text>
            </View>
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@company.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
              accessibilityLabel="Email"
            />
            <Field
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Your password"
              secureTextEntry
              autoCapitalize="none"
              textContentType="password"
              accessibilityLabel="Password"
              onSubmitEditing={submit}
            />
            <PrimaryButton
              label="Sign in"
              onPress={submit}
              loading={busy}
              disabled={!configured || !online}
            />
            <Pressable
              onPress={() => router.push("/reset-password" as never)}
              accessibilityRole="button"
              accessibilityLabel="Forgot password"
              style={styles.linkButton}
            >
              <Text style={styles.link}>Forgot password?</Text>
            </Pressable>
          </View>

          <Text style={styles.footer}>
            Use the same account as the web app. Access follows your role and
            Supabase security rules.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  flex: { flex: 1 },
  content: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    gap: spacing.xl,
  },
  brand: { alignItems: "center", gap: spacing.sm },
  badge: {
    width: 56,
    height: 56,
    borderRadius: radius.control,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontSize: 20, fontWeight: "600", color: colors.onPrimary },
  title: { fontSize: 32, lineHeight: 38, fontWeight: "600", color: colors.ink },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    textAlign: "center",
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: spacing.xl,
    gap: spacing.lg,
    ...shadow,
  },
  cardTitle: { fontSize: 20, lineHeight: 25, fontWeight: "600", color: colors.ink },
  cardSubtitle: { marginTop: 4, fontSize: 14, lineHeight: 18, color: colors.muted },
  linkButton: { alignItems: "center", paddingVertical: spacing.xs, minHeight: 44, justifyContent: "center" },
  link: { fontSize: 14, fontWeight: "600", color: colors.brand },
  footer: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.quiet,
    textAlign: "center",
  },
});
