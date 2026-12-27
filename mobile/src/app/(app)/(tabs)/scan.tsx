import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Keyboard,
  Pressable,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from "react-native";
import Text from "@/components/text";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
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
import { rememberProject } from "@/lib/project-cache";
import { fetchProject, type ProjectDetail } from "@/lib/data";
import {
  lookupCode,
  normalizeScannedCode,
  scanForProject,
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
  if (result.action === "checked_in") {
    return { bg: colors.positiveSoft, fg: colors.positive, icon: "checkmark-circle-outline" };
  }
  if (result.action === "checked_out") {
    return { bg: colors.infoSoft, fg: colors.info, icon: "arrow-up-circle-outline" };
  }
  return { bg: colors.brandSoft, fg: colors.brand, icon: "search-outline" };
}

function actionLabel(result: ScanOutcome): string {
  switch (result.action) {
    case "checked_in":
      return "Checked in";
    case "checked_out":
      return "Checked out";
    case "lookup":
      return "Found";
    default:
      return "Not accepted";
  }
}

export default function ScanScreen() {
  const params = useLocalSearchParams<{ projectId?: string }>();
  const projectId =
    typeof params.projectId === "string" && params.projectId
      ? params.projectId
      : null;
  const { profile } = useAuth();
  const online = useOnline();
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [manual, setManual] = useState("");
  const [result, setResult] = useState<ScanOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const manualFocusedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resultAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidShow", () => {
      if (!manualFocusedRef.current) return;
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
    });
    return () => sub.remove();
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

  useEffect(() => {
    setResult(null);
    setManual("");
    busyRef.current = false;
    if (timerRef.current) clearTimeout(timerRef.current);
    if (!projectId) {
      setProject(null);
      return;
    }
    let active = true;
    fetchProject(projectId)
      .then((next) => {
        if (next) rememberProject(next);
        if (active) setProject(next);
      })
      .catch(() => {
        if (active) setProject(null);
      });
    return () => {
      active = false;
    };
  }, [projectId]);

  const resetScan = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    busyRef.current = false;
    setBusy(false);
    setResult(null);
    setManual("");
  }, []);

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
          message: "Connect to the internet to scan, check in or check out gear.",
        });
        return;
      }
      if (!code || busyRef.current) return;
      Keyboard.dismiss();
      manualFocusedRef.current = false;
      setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: true }), 120);
      busyRef.current = true;
      setBusy(true);
      setResult(null);
      try {
        const next = projectId
          ? await scanForProject(projectId, code)
          : await lookupCode(code);
        setResult(next);
        await Haptics.notificationAsync(
          next.ok
            ? Haptics.NotificationFeedbackType.Success
            : Haptics.NotificationFeedbackType.Error,
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Could not process that scan.";
        setResult({
          ok: false,
          action: "error",
          kind: "unknown",
          code,
          title: "Scan failed",
          message,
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
    [projectId, online],
  );

  const tone = result ? outcomeTone(result) : null;

  const revealManualInput = () => {
    manualFocusedRef.current = true;
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 220);
  };

  return (
    <Screen scrollRef={scrollRef} contentStyle={{ gap: spacing.lg }}>
      <PageHeader
        title={projectId ? "Project scan" : "Scan gear"}
        subtitle={
          projectId
            ? project
              ? `${project.job_id} · ${project.event_name ?? "Project"}`
              : "Loading project…"
            : "Asset tag, flight case or numbered unit"
        }
      />

      {projectId && (
        <View style={styles.contextRow}>
          <View style={styles.contextText}>
            <Ionicons name="cube-outline" size={16} color={colors.brand} />
            <Text style={styles.contextLabel} numberOfLines={1}>
              Open checkouts check in · planned gear checks out
            </Text>
          </View>
          <View style={styles.contextLinks}>
            {project ? (
              <Pressable
                onPress={() => router.push(`/(app)/projects/${project.id}` as never)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Open project"
              >
                <Text style={styles.contextLink}>Project</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => router.replace("/(app)/(tabs)/scan" as never)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Switch to lookup"
            >
              <Text style={styles.contextLink}>Lookup</Text>
            </Pressable>
          </View>
        </View>
      )}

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
                  {actionLabel(result)}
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
                busy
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
                  ? "Camera access is off. Enable it to scan, or type a code below."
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

      <Sheet style={styles.manualCard}>
        <Text style={styles.manualTitle}>Or enter code manually</Text>
        <View style={styles.manualRow}>
          <Field
            value={manual}
            onChangeText={setManual}
            placeholder="Tag, case or unit code"
            autoCapitalize="characters"
            autoCorrect={false}
            accessibilityLabel="Gear code"
            returnKeyType="done"
            onSubmitEditing={() => void processCode(manual)}
            onFocus={revealManualInput}
            onBlur={() => {
              manualFocusedRef.current = false;
            }}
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

      {profile && !projectId && (
        <Text style={[textStyles.small, { textAlign: "center" }]}>
          Looking up as {profile.role}. Open a project to check gear in or out.
        </Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  contextRow: {
    gap: spacing.xs,
  },
  contextText: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  contextLabel: {
    flex: 1,
    fontSize: 13,
    lineHeight: 17,
    color: colors.muted,
  },
  contextLinks: {
    flexDirection: "row",
    gap: spacing.lg,
    marginLeft: spacing.xl,
  },
  contextLink: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.link,
    paddingVertical: spacing.xs,
  },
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
    padding: spacing.xl,
    gap: spacing.md,
    backgroundColor: colors.soft,
  },
  resultPanel: {
    flex: 1,
    padding: spacing.xl,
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
  manualCard: { padding: spacing.xl, gap: spacing.md },
  manualTitle: { fontSize: 16, lineHeight: 22, fontWeight: "500", color: colors.ink },
  manualRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  manualButton: { minHeight: 46, paddingHorizontal: spacing.lg },
});
