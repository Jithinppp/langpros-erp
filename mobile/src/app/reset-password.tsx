import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ErrorBanner, Field, GhostButton, PageHeader, PrimaryButton, Screen, SuccessBanner } from "@/components/ui";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useOnline } from "@/lib/network";
import { colors, radius, shadow, spacing } from "@/lib/theme";

export default function ResetPasswordScreen() {
  const router = useRouter();
  const online = useOnline();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit() {
    if (!online) {
      setError("You're offline. Connect to the internet to reset your password.");
      return;
    }
    if (!email.trim()) {
      setError("Enter your email address.");
      return;
    }
    if (!isSupabaseConfigured) {
      setError("Supabase is not configured yet.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
    );
    setBusy(false);
    if (resetError) {
      setError(resetError.message);
      return;
    }
    setSent(true);
  }

  return (
    <Screen>
      <PageHeader title="Reset password" back />
      <View style={styles.card}>
        <Text style={styles.copy}>
          Enter your account email and we&apos;ll send a password reset link.
        </Text>
        {error && <ErrorBanner message={error} />}
        {sent && (
          <SuccessBanner message="If that email has an account, a reset link is on its way." />
        )}
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@company.com"
          keyboardType="email-address"
          autoCapitalize="none"
          accessibilityLabel="Email"
        />
        <PrimaryButton label="Send reset link" onPress={submit} loading={busy} disabled={!online} />
        <GhostButton label="Back to sign in" onPress={() => router.back()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: spacing.xl,
    gap: spacing.lg,
    ...shadow,
  },
  copy: { fontSize: 14, lineHeight: 20, color: colors.muted },
});
