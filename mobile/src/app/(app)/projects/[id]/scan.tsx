import { useRefreshHandler } from "@/lib/refresh";
import FeatureGate from "@/components/FeatureGate";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Keyboard,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import Text from "@/components/text";
import { ScanProjectSkeleton } from "@/components/skeletons";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import {
  EmptyState,
  Field,
  GhostButton,
  PrimaryButton,
  Screen,
  Sheet,
  textStyles,
} from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useOnline } from "@/lib/network";
import { rememberProject } from "@/lib/project-cache";
import {
  fetchAssignedProjectIds,
  fetchProject,
  type ProjectDetail,
} from "@/lib/data";
import { isInvLike, isTech } from "@/lib/roles";
import {
  commitProjectScan,
  normalizeScannedCode,
  prepareProjectScan,
  type PendingScan,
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
  return { bg: colors.infoSoft, fg: colors.info, icon: "arrow-up-circle-outline" };
}

function actionLabel(result: ScanOutcome): string {
  switch (result.action) {
    case "checked_in":
      return "Checked in";
    case "checked_out":
      return "Checked out";
    default:
      return "Not accepted";
  }
}

function pendingTone(pending: PendingScan): {
  bg: string;
  fg: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  confirm: string;
} {
  if (pending.action === "checked_in") {
    return {
      bg: colors.positiveSoft,
      fg: colors.positive,
      icon: "log-in-outline",
      title: "Confirm check in",
      confirm: "Check in",
    };
  }
  return {
    bg: colors.infoSoft,
    fg: colors.info,
    icon: "log-out-outline",
    title: "Confirm check out",
    confirm: "Check out",
  };
}

function ProjectScanContent() {
  const params = useLocalSearchParams<{
    id: string;
    expectedCode?: string;
    expectedName?: string;
  }>();
  const projectId = typeof params.id === "string" ? params.id : "";
  const expectedCode =
    typeof params.expectedCode === "string" && params.expectedCode.trim()
      ? params.expectedCode.trim()
      : null;
  const expectedName =
    typeof params.expectedName === "string" && params.expectedName.trim()
      ? params.expectedName.trim()
      : null;

  const { profile, user } = useAuth();
  const online = useOnline();
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loadingProject, setLoadingProject] = useState(true);
  const [assignment, setAssignment] = useState<{
    projectId: string;
    assigned: boolean;
  } | null>(null);
  const [manual, setManual] = useState("");
  const [result, setResult] = useState<ScanOutcome | null>(null);
  const [pending, setPending] = useState<PendingScan | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resultAnim = useRef(new Animated.Value(0)).current;

  const backToProject = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(`/(app)/projects/${projectId}` as never);
  }, [router, projectId]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        backToProject();
        return true;
      });
      return () => sub.remove();
    }, [backToProject]),
  );

  const load = useCallback(async () => {
    if (!projectId) {
      setLoadingProject(false);
      return;
    }
    try {
      const [detail, ids] = await Promise.all([
        fetchProject(projectId),
        profile && user && isTech(profile.role)
          ? fetchAssignedProjectIds(user.id)
          : Promise.resolve(new Set<string>()),
      ]);
      if (detail) rememberProject(detail);
      setProject(detail);
      setAssignment(
        profile && user && isTech(profile.role)
          ? { projectId, assigned: ids.has(projectId) }
          : null,
      );
    } catch {
      setProject(null);
    } finally {
      setLoadingProject(false);
    }
  }, [projectId, profile, user]);

  useEffect(() => {
    void load();
  }, [load]);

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

  const role = profile?.role ?? null;
  const frozenProject = Boolean(
    project && ["completed", "cancelled"].includes(project.status),
  );
  const techAssigned =
    assignment?.projectId === projectId ? assignment.assigned : null;
  const checkingProjectAccess = Boolean(
    profile && isTech(profile.role) && techAssigned === null,
  );
  const canProjectScan = Boolean(
    project &&
      role &&
      !frozenProject &&
      (isInvLike(role) || (isTech(role) && techAssigned === true)),
  );
  const projectBlockedMessage = frozenProject
    ? "This project is completed or cancelled — scanning is closed."
    : "Only assigned technicians and inventory managers can scan gear on this project.";

  const resetScan = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    busyRef.current = false;
    setBusy(false);
    setResult(null);
    setPending(null);
    setConfirming(false);
    setManual("");
  }, []);

  const refreshProject = useCallback(async () => {
    resetScan();
    await load();
  }, [load, resetScan]);
  useRefreshHandler(refreshProject);

  const cancelPending = useCallback(() => {
    if (confirming) return;
    setPending(null);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      busyRef.current = false;
    }, 600);
  }, [confirming]);

  const confirmPending = useCallback(async () => {
    if (!pending || !projectId || confirming) return;
    setConfirming(true);
    try {
      const outcome = await commitProjectScan(projectId, pending);
      setPending(null);
      setResult(outcome);
      await Haptics.notificationAsync(
        outcome.ok
          ? Haptics.NotificationFeedbackType.Success
          : Haptics.NotificationFeedbackType.Error,
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not process that scan.";
      setPending(null);
      setResult({
        ok: false,
        action: "error",
        kind: pending.kind,
        code: pending.code,
        title: "Scan failed",
        message,
        assetId: pending.assetId,
        caseId: pending.caseId,
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setConfirming(false);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        busyRef.current = false;
      }, 1200);
    }
  }, [pending, projectId, confirming]);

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
      if (!canProjectScan) {
        setResult({
          ok: false,
          action: "error",
          kind: "unknown",
          code,
          title: "Scanning not allowed",
          message: projectBlockedMessage,
        });
        return;
      }
      Keyboard.dismiss();
      busyRef.current = true;
      setBusy(true);
      setResult(null);
      setPending(null);
      let keepLocked = false;
      try {
        const prepared = await prepareProjectScan(projectId, code);
        if (prepared.ok) {
          if (
            expectedCode &&
            prepared.pending.code.trim().toUpperCase() !==
              expectedCode.toUpperCase()
          ) {
            setResult({
              ok: false,
              action: "error",
              kind: "unknown",
              code: prepared.pending.code,
              title: "Wrong item scanned",
              message: `This scan is for ${expectedName ?? expectedCode}. You scanned ${prepared.pending.title}.`,
            });
            await Haptics.notificationAsync(
              Haptics.NotificationFeedbackType.Error,
            );
            return;
          }
          keepLocked = true;
          setManual("");
          setPending(prepared.pending);
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          return;
        }
        setResult(prepared.outcome);
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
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
        if (!keepLocked) {
          if (timerRef.current) clearTimeout(timerRef.current);
          timerRef.current = setTimeout(() => {
            busyRef.current = false;
          }, 1200);
        }
      }
    },
    [
      projectId,
      online,
      expectedCode,
      expectedName,
      canProjectScan,
      projectBlockedMessage,
    ],
  );

  const tone = result ? outcomeTone(result) : null;
  const pendingLook = pending ? pendingTone(pending) : null;

  return (
    <>
      <Screen contentStyle={{ gap: spacing.lg }}>
        <View style={styles.scanHeader}>
          <View style={styles.scanTitleRow}>
            <Pressable
              onPress={backToProject}
              style={styles.backButton}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="chevron-back" size={24} color={colors.ink} />
            </Pressable>
            <Text style={styles.scanTitle}>Project scan</Text>
          </View>
          {project ? (
            <View style={styles.scanMeta}>
              <Text style={styles.scanEventName} numberOfLines={2}>
                {project.event_name ?? project.clients?.name ?? "Project"}
              </Text>
              <View style={styles.scanJobPill}>
                <Text style={styles.scanJobId} numberOfLines={1}>
                  {project.job_id}
                </Text>
              </View>
            </View>
          ) : loadingProject ? (
            <Text style={styles.scanEventName}>Loading project…</Text>
          ) : null}
        </View>

        {loadingProject ? (
          <ScanProjectSkeleton />
        ) : !project ? (
          <EmptyState
            title="Project not found"
            hint="It may have been archived or deleted."
            actionLabel="Back to projects"
            onAction={() => router.replace("/(app)/(tabs)/projects" as never)}
          />
        ) : checkingProjectAccess ? (
          <ScanProjectSkeleton />
        ) : !canProjectScan ? (
          <EmptyState
            title="Project scanning unavailable"
            hint={projectBlockedMessage}
            actionLabel="Back to project"
            onAction={backToProject}
          />
        ) : (
          <>
            {expectedCode ? (
              <Sheet style={styles.expectedCard}>
                <View style={styles.expectedIcon}>
                  <Ionicons
                    name="scan-outline"
                    size={15}
                    color={colors.brand}
                  />
                </View>
                <Text style={styles.expectedName} numberOfLines={1}>
                  {expectedName || "Item"}
                </Text>
                <Text style={styles.expectedCode} numberOfLines={1}>
                  {expectedCode}
                </Text>
              </Sheet>
            ) : null}

            <Sheet style={styles.manualCard}>
              <Text style={styles.manualTitle}>Or enter code manually</Text>
              <View style={styles.manualRow}>
                <Field
                  value={manual}
                  onChangeText={setManual}
                  placeholder="Tag, kit or case code"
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
                        onPress={() =>
                          router.push(`/(app)/assets/${result.assetId}` as never)
                        }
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
                    ) : null}
                    <PrimaryButton
                      label={result.ok ? "Scan next" : "Scan again"}
                      onPress={result.ok ? backToProject : resetScan}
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
                      busy || pending || confirming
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
          </>
        )}
      </Screen>

      <Modal
        visible={Boolean(pending && pendingLook)}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={cancelPending}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={cancelPending}
            accessibilityRole="button"
            accessibilityLabel="Cancel"
          />
          {pending && pendingLook ? (
            <View style={styles.modalCard} accessibilityViewIsModal>
              <View style={[styles.modalIcon, { backgroundColor: pendingLook.bg }]}>
                <Ionicons
                  name={pendingLook.icon}
                  size={24}
                  color={pendingLook.fg}
                />
              </View>
              <Text style={styles.modalTitle}>{pendingLook.title}</Text>
              <View style={styles.modalItemBlock}>
                <Text style={styles.modalKind}>
                  {pending.kind === "kit"
                    ? "Kit"
                    : pending.kind === "case"
                      ? "Flight case"
                      : "Asset"}
                </Text>
                <Text style={styles.modalItem}>{pending.title}</Text>
                <Text style={styles.modalCode}>{pending.code}</Text>
                <Text style={styles.modalDetail}>{pending.detail}</Text>
                {pending.members && pending.members.length > 0 ? (
                  <Text style={styles.modalMembers} numberOfLines={5}>
                    {pending.members.join(" · ")}
                  </Text>
                ) : null}
              </View>
              <View style={styles.modalActions}>
                <GhostButton
                  label="Cancel"
                  onPress={cancelPending}
                  disabled={confirming}
                  style={styles.modalButton}
                />
                <PrimaryButton
                  label={pendingLook.confirm}
                  onPress={() => void confirmPending()}
                  loading={confirming}
                  style={styles.modalButton}
                />
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  scanHeader: {
    gap: spacing.sm,
  },
  scanTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  backButton: {
    width: 44,
    height: 44,
    marginLeft: -8,
    alignItems: "center",
    justifyContent: "center",
  },
  scanTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 32,
    lineHeight: 36,
    fontWeight: "300",
    color: colors.ink,
  },
  scanMeta: {
    gap: spacing.sm,
  },
  scanJobPill: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.brandSoft,
  },
  scanJobId: {
    fontFamily: monoFont,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    color: colors.brand,
  },
  scanEventName: {
    fontSize: 16,
    lineHeight: 22,
    color: colors.muted,
  },
  expectedCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  expectedIcon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: colors.brandSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  expectedName: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  expectedCode: {
    fontFamily: monoFont,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: colors.brand,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 17, 19, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: spacing.xl,
    gap: spacing.md,
    shadowColor: "#000000",
    shadowOpacity: 0.18,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  modalIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "500",
    color: colors.ink,
  },
  modalItemBlock: { gap: 4 },
  modalKind: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: colors.muted,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  modalItem: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500",
    color: colors.ink,
  },
  modalCode: {
    fontFamily: monoFont,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    color: colors.brand,
  },
  modalDetail: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  modalMembers: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 17,
    color: colors.ink,
  },
  modalActions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  modalButton: { flex: 1, paddingHorizontal: spacing.sm },
});

export default function ProjectScanScreen() {
  return (
    <FeatureGate feature="projects">
      <ProjectScanContent />
    </FeatureGate>
  );
}
