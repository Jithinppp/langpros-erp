import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from "react-native";
import { Redirect, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ErrorBanner,
  Field,
  LoadingView,
  OfflineBanner,
  OrgName,
  PrimaryButton,
  orgName,
} from "@/components/ui";
import Text from "@/components/text";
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
  const scrollRef = useRef<ScrollViewInstance>(null);

  const ensureVisible = (toEnd: boolean) => {
    setTimeout(() => {
      if (toEnd) scrollRef.current?.scrollToEnd({ animated: true });
      else scrollRef.current?.scrollTo({ y: 0, animated: true });
    }, 180);
  };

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
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(194, 226, 253, 0.08)", "rgba(194, 226, 253, 0.5)", "rgba(250, 249, 249, 0)"]}
        locations={[0, 0.32, 0.78]}
        style={styles.glow}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          ref={scrollRef}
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
                <Text style={styles.title}>Welcome back</Text>
                <Text style={styles.subtitle}>
                  Sign in to manage your inventory.
                </Text>
              </View>

              {!online && <OfflineBanner />}
              {!configured && (
                <ErrorBanner message="Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to mobile/.env.local (copy from .env.example)." />
              )}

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
                onFocus={() => ensureVisible(false)}
              />

              <View>
                <Field
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  secureTextEntry
                  autoCapitalize="none"
                  textContentType="password"
                  accessibilityLabel="Password"
                  onSubmitEditing={submit}
                  onFocus={() => ensureVisible(true)}
                />
                <Pressable
                  onPress={() => router.push("/reset-password" as never)}
                  accessibilityRole="button"
                  accessibilityLabel="Forgot password"
                  hitSlop={10}
                  style={styles.forgotButton}
                >
                  <Text style={styles.forgot}>Forgot password?</Text>
                </Pressable>
              </View>

              <PrimaryButton
                label="Sign in"
                onPress={submit}
                loading={busy}
                disabled={!configured || !online}
                style={{ marginTop: spacing.xs }}
              />

              {error && <ErrorBanner message={error} />}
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
    paddingHorizontal: spacing.lg,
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
    padding: spacing.xxl,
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
  forgotButton: {
    alignSelf: "flex-end",
    minHeight: 32,
    justifyContent: "center",
    marginTop: 4,
  },
  forgot: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.link,
  },
  footer: {
    marginTop: spacing.xxl,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 17,
    color: colors.quiet,
  },
});
