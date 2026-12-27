import { useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from "react-native";
import { Redirect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ErrorBanner, Field, LoadingView, OfflineBanner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useOnline } from "@/lib/network";
import { colors, spacing } from "@/lib/theme";

const LAVENDER = "#6C63FF";
const LAVENDER_PRESSED = "#594FE6";
const LAVENDER_BORDER = "#CBC5F6";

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
          <View style={styles.hero}>
            <Ionicons
              name="shield-checkmark"
              size={68}
              color={LAVENDER}
            />
            <View style={styles.dot} />
            <Text style={styles.title}>Welcome Back</Text>
            <Text style={styles.subtitle}>
              Log in to your account to continue.
            </Text>
          </View>

          {!online && <OfflineBanner />}
          {!configured && (
            <ErrorBanner message="Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to mobile/.env.local (copy from .env.example)." />
          )}
          {error && <ErrorBanner message={error} />}

          <View style={styles.form}>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email</Text>
              <Field
                value={email}
                onChangeText={setEmail}
                placeholder="Enter your email"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="emailAddress"
                accessibilityLabel="Email"
                inputStyle={styles.input}
                focusColor={LAVENDER}
                onFocus={() => ensureVisible(false)}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Password</Text>
              <Field
                value={password}
                onChangeText={setPassword}
                placeholder="Enter your password"
                secureTextEntry
                autoCapitalize="none"
                textContentType="password"
                accessibilityLabel="Password"
                onSubmitEditing={submit}
                inputStyle={styles.input}
                focusColor={LAVENDER}
                onFocus={() => ensureVisible(true)}
              />
              <Pressable
                onPress={() => router.push("/reset-password" as never)}
                accessibilityRole="button"
                accessibilityLabel="Forgot password"
                hitSlop={10}
                style={styles.forgotButton}
              >
                <Text style={styles.forgot}>Forgot Password?</Text>
              </Pressable>
            </View>

            <Pressable
              onPress={submit}
              disabled={busy || !configured || !online}
              accessibilityRole="button"
              accessibilityLabel="Sign in"
              accessibilityState={{ disabled: busy || !configured || !online }}
              style={({ pressed }) => [
                styles.signInButton,
                (busy || !configured || !online) && { opacity: 0.55 },
                pressed && { backgroundColor: LAVENDER_PRESSED },
              ]}
            >
              {busy ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={styles.signInText}>Sign In</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.card },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
    gap: spacing.xl,
  },
  hero: {
    alignItems: "center",
    gap: spacing.sm,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: LAVENDER,
    marginTop: -2,
    marginBottom: spacing.xs,
  },
  title: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: "600",
    color: colors.ink,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    textAlign: "center",
  },
  form: {
    gap: spacing.lg,
  },
  fieldGroup: {
    gap: spacing.xs,
  },
  label: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "600",
    color: colors.ink,
  },
  input: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: LAVENDER_BORDER,
    backgroundColor: colors.card,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    shadowOpacity: 0,
    elevation: 0,
  },
  forgotButton: {
    alignSelf: "flex-end",
    minHeight: 32,
    justifyContent: "center",
  },
  forgot: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
    color: LAVENDER,
  },
  signInButton: {
    minHeight: 54,
    borderRadius: 999,
    backgroundColor: LAVENDER,
    alignItems: "center",
    justifyContent: "center",
  },
  signInText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.white,
  },
});
