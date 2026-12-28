import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ErrorBanner,
  Field,
  GhostButton,
  OrgName,
  PrimaryButton,
  SuccessBanner,
  orgName,
} from "@/components/ui";
import Text from "@/components/text";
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
    <SafeAreaView style={styles.safe}>
      <LinearGradient
        pointerEvents="none"
        colors={[
          "rgba(123, 80, 255, 0)",
          "rgba(123, 80, 255, 0.10)",
          "rgba(123, 80, 255, 0.22)",
          "rgba(123, 80, 255, 0.10)",
          "rgba(123, 80, 255, 0)",
        ]}
        locations={[0, 0.25, 0.5, 0.75, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.glow}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.inner}>
            <View style={styles.orgWrap}>
              <OrgName />
            </View>

            <View style={styles.card}>
              <View>
                <Text style={styles.title}>Reset password</Text>
                <Text style={styles.subtitle}>
                  Enter your account email and we&apos;ll send a password reset
                  link.
                </Text>
              </View>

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
                autoCorrect={false}
                accessibilityLabel="Email"
                onSubmitEditing={submit}
              />

              <PrimaryButton
                label="Send reset link"
                onPress={submit}
                loading={busy}
                disabled={!online}
              />
              <GhostButton label="Back to sign in" onPress={() => router.back()} />
            </View>

            <Text style={styles.footer}>
              © {new Date().getFullYear()} {orgName}
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.page },
  flex: { flex: 1 },
  glow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 560,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: 40,
  },
  inner: {
    width: "100%",
    maxWidth: 384,
    alignSelf: "center",
  },
  orgWrap: {
    alignItems: "center",
    marginBottom: 28,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: spacing.xl,
    gap: spacing.lg,
    ...shadow,
  },
  title: {
    fontSize: 32,
    lineHeight: 36,
    fontWeight: "300",
    color: colors.ink,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 15,
    lineHeight: 24,
    color: colors.muted,
  },
  footer: {
    marginTop: spacing.xxl,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 17,
    color: colors.quiet,
  },
});
