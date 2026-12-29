import { useRefreshHandler } from "@/lib/refresh";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Keyboard,
  StyleSheet,
  View,
} from "react-native";
import Text from "@/components/text";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect, useRouter } from "expo-router";
import {
  Field,
  GhostButton,
  PageHeader,
  PrimaryButton,
  Screen,
  Sheet,
  textStyles,
} from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useOnline } from "@/lib/network";
import {
  lookupCode,
  normalizeScannedCode,
  type ScanOutcome,
} from "@/lib/scan";
import { colors, monoFont, spacing, surfaceRadius } from "@/lib/theme";

function outcomeTone(result: ScanOutcome): {
  bg: string;
  fg: string;
  icon: keyof typeof Ionicons.glyphMap;
} {
  if (!result.ok) {
    return { bg: colors.negativeSoft, fg: colors.negative, icon: "alert-circle-outline" };
  }
  return { bg: colors.brandSoft, fg: colors.brand, icon: "search-outline" };
}

export default function ScanScreen() {
  const { profile } = useAuth();
  const online = useOnline();
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [focused, setFocused] = useState(false);
  const [manual, setManual] = useState("");
  const [result, setResult] = useState<ScanOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resultAnim = useRef(new Animated.Value(0)).current;

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!result) {
      resultAnim.setValue(0);
      return;
    }
    resultAnim.setValue(0);
    Animated.spring(resultAnim, {
      toValue: 1,
      damping: 16,
      stiffness: 180,
      mass: 0.7,
      useNativeDriver: true,
    }).start();
  }, [result, resultAnim]);

  const resetScan = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    busyRef.current = false;
    setBusy(false);
    setResult(null);
    setManual("");
  }, []);

  useRefreshHandler(resetScan);

  const processCode = useCallback(
    async (raw: string) => {
      const code = normalizeScannedCode(raw);
      if (!online) {
        setResult({
          ok: false,
          action: "error",
          kind: "unknown",
          code,
          title: "You're offline",
          message: "Connect to the internet to scan or look up gear.",
        });
        return;
      }
      if (!code || busyRef.current) return;
      Keyboard.dismiss();
      busyRef.current = true;
      setBusy(true);
      setResult(null);
      try {
        const next = await lookupCode(code);
        setResult(next);
        await Haptics.notificationAsync(
          next.ok
            ? Haptics.NotificationFeedbackType.Success
            : Haptics.NotificationFeedbackType.Error,
        );
      } catch (err) {
        setResult({
          ok: false,
          action: "error",
          kind: "unknown",
          code,
          title: "Scan failed",
          message:
            err instanceof Error ? err.message : "Could not look up that code.",
        });
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } finally {
        setBusy(false);
        setManual("");
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          busyRef.current = false;
        }, 1200);
      }
    },
    [online],
  );

  const tone = result ? outcomeTone(result) : null;

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <PageHeader
        title="Scan gear"
        subtitle="Asset tag, kit, flight case or numbered unit"
      />

      <Sheet style={styles.manualCard}>
        <Text style={styles.manualTitle}>Or enter code manually</Text>
        <View style={styles.manualRow}>
          <Field
            value={manual}
            onChangeText={setManual}
            placeholder="Tag, kit, case or unit code"
            autoCapitalize="characters"
            autoCorrect={false}
            accessibilityLabel="Gear code"
            returnKeyType="done"
            onSubmitEditing={() => void processCode(manual)}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            label={busy ? "Checking…" : "Go"}
            onPress={() => void processCode(manual)}
            disabled={!online || !manual.trim()}
            loading={busy}
            style={styles.manualButton}
          />
        </View>
      </Sheet>

      <View style={styles.cameraWrap}>
        {result && tone ? (
          <Animated.View
            style={[
              styles.resultPanel,
              {
                backgroundColor: tone.bg,
                opacity: resultAnim,
                transform: [
                  {
                    scale: resultAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.96, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={styles.resultTop}>
              <Ionicons name={tone.icon} size={34} color={tone.fg} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.resultAction, { color: tone.fg }]}>
                  {result.ok ? "Found" : "Not accepted"}
                </Text>
                <Text
                  style={[styles.resultTitle, { color: tone.fg }]}
                  numberOfLines={2}
                >
                  {result.title}
                </Text>
              </View>
            </View>
            {result.code ? (
              <Text style={[styles.resultCode, { color: tone.fg }]} numberOfLines={1}>
                {result.code}
              </Text>
            ) : null}
            <Text style={styles.resultMessage} numberOfLines={3}>
              {result.message}
            </Text>
            <View style={styles.resultActions}>
              {result.assetId ? (
                <GhostButton
                  label="Open asset"
                  icon="cube-outline"
                  onPress={() => router.push(`/(app)/assets/${result.assetId}` as never)}
                  style={styles.resultActionButton}
                />
              ) : result.kind === "kit" && result.kitId ? (
                <GhostButton
                  label="Open kit"
                  icon="albums-outline"
                  onPress={() =>
                    router.push(`/(app)/kits/${result.kitId}` as never)
                  }
                  style={styles.resultActionButton}
                />
              ) : result.kind === "case" && result.caseId ? (
                <GhostButton
                  label="Flight cases"
                  icon="briefcase-outline"
                  onPress={() => router.push("/(app)/cases" as never)}
                  style={styles.resultActionButton}
                />
              ) : result.kind === "unit" && result.unitId ? (
                <GhostButton
                  label="Units"
                  icon="pricetags-outline"
                  onPress={() => router.push("/(app)/units" as never)}
                  style={styles.resultActionButton}
                />
              ) : null}
              <PrimaryButton
                label="Scan again"
                onPress={resetScan}
                style={styles.resultActionButton}
              />
            </View>
          </Animated.View>
        ) : online && permission?.granted ? (
          <>
            <CameraView
              style={styles.camera}
              facing="back"
              barcodeScannerSettings={{
                barcodeTypes: ["qr", "code128", "code39", "ean13"],
              }}
              onBarcodeScanned={
                busy || !focused
                  ? undefined
                  : (event) => {
                      void processCode(event.data);
                    }
              }
            />
            <View pointerEvents="none" style={styles.viewfinder} />
            <View pointerEvents="none" style={styles.cameraHint}>
              <Text style={styles.cameraHintText}>
                Point at the QR or barcode
              </Text>
            </View>
            {busy && (
              <View style={styles.processing}>
                <ActivityIndicator color={colors.white} />
                <Text style={styles.processingText}>Checking…</Text>
              </View>
            )}
          </>
        ) : (
          <View style={styles.cameraOff}>
            <Ionicons name="camera-outline" size={36} color={colors.muted} />
            <Text style={[textStyles.muted, { textAlign: "center" }]}>
              {!online
                ? "Offline — scanning needs internet."
                : permission && !permission.granted
                  ? "Camera access is off. Enable it to scan, or type a code above."
                  : "Preparing camera…"}
            </Text>
            {permission && !permission.canAskAgain && !permission.granted && (
              <Text style={textStyles.small}>
                Allow camera access in your device Settings.
              </Text>
            )}
            {!permission?.granted && permission?.canAskAgain !== false && online && (
              <PrimaryButton
                label="Allow camera"
                onPress={() => void requestPermission()}
                icon="camera-outline"
              />
            )}
          </View>
        )}
      </View>

      {profile ? (
        <Text style={[textStyles.small, { textAlign: "center" }]}>
          Looking up as {profile.role}. Open a project to check gear in or out.
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cameraWrap: {
    height: 340,
    overflow: "hidden",
    borderRadius: surfaceRadius,
    backgroundColor: colors.inkBlack,
  },
  camera: { flex: 1 },
  viewfinder: {
    position: "absolute",
    top: 72,
    left: "50%",
    width: 196,
    height: 196,
    marginLeft: -98,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 24,
  },
  cameraHint: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 16,
    alignItems: "center",
  },
  cameraHintText: {
    backgroundColor: "rgba(15, 17, 19, 0.78)",
    color: colors.primary,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: "hidden",
  },
  processing: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  processingText: { color: colors.white, fontSize: 14, fontWeight: "500" },
  cameraOff: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.soft,
  },
  resultPanel: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  resultTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  resultAction: { fontSize: 12, lineHeight: 16, fontWeight: "500" },
  resultTitle: { fontSize: 20, lineHeight: 25, fontWeight: "500" },
  resultCode: { fontSize: 13, lineHeight: 18, fontWeight: "500", fontFamily: monoFont },
  resultMessage: { fontSize: 14, lineHeight: 20, color: colors.ink },
  resultActions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: "auto",
  },
  resultActionButton: { flex: 1, paddingHorizontal: spacing.sm },
  manualCard: { padding: spacing.lg, gap: spacing.md },
  manualTitle: { fontSize: 16, lineHeight: 22, fontWeight: "500", color: colors.ink },
  manualRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  manualButton: { minHeight: 46, paddingHorizontal: spacing.lg },
});
