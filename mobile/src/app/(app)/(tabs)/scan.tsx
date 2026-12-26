import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Card,
  Field,
  GhostButton,
  PageHeader,
  Pill,
  PrimaryButton,
  Screen,
  textStyles,
} from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useOnline } from "@/lib/network";
import { fetchProject, type ProjectDetail } from "@/lib/data";
import {
  lookupCode,
  normalizeScannedCode,
  scanForProject,
  type ScanOutcome,
} from "@/lib/scan";
import { colors, floatingShadow, radius, shadow, spacing } from "@/lib/theme";

function outcomeTone(result: ScanOutcome): { bg: string; fg: string; icon: keyof typeof Ionicons.glyphMap } {
  if (!result.ok) {
    return { bg: colors.negativeSoft, fg: colors.negative, icon: "alert-circle-outline" };
  }
  if (result.action === "checked_in") {
    return { bg: colors.positiveSoft, fg: colors.positive, icon: "arrow-down-circle-outline" };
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
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    setResult(null);
    setManual("");
    if (!projectId) {
      setProject(null);
      return;
    }
    let active = true;
    fetchProject(projectId)
      .then((next) => {
        if (active) setProject(next);
      })
      .catch(() => {
        if (active) setProject(null);
      });
    return () => {
      active = false;
    };
  }, [projectId]);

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
        }, 1600);
      }
    },
    [projectId, online],
  );

  const tone = result ? outcomeTone(result) : null;

  return (
    <Screen>
      <PageHeader
        title={projectId ? "Project scan" : "Scan gear"}
        subtitle={
          projectId
            ? project
              ? `${project.job_id} · ${project.event_name ?? "Project"}`
              : "Loading project…"
            : "Scan an asset, flight case or numbered unit"
        }
        right={profile ? <Pill label={profile.role} tone="brand" /> : undefined}
      />

      {projectId && (
        <Card style={styles.modeCard}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.modeTitle}>Project movement mode</Text>
            <Text style={textStyles.muted}>
              Open checkouts check back in; planned gear checks out. Flight-case
              codes move the whole case.
            </Text>
          </View>
          {project ? (
            <GhostButton
              label={`Open project ${project.job_id}`}
              icon="briefcase-outline"
              onPress={() => router.push(`/(app)/projects/${project.id}` as never)}
            />
          ) : null}
          <GhostButton
            label="Switch to lookup"
            icon="search-outline"
            onPress={() => router.replace("/(app)/(tabs)/scan" as never)}
          />
        </Card>
      )}

      {!online && (
        <Card>
          <Text style={textStyles.muted}>
            You&apos;re offline. Scanning and gear movements are disabled until
            the connection returns.
          </Text>
        </Card>
      )}

      <View style={styles.cameraWrap}>
        {online && permission?.granted ? (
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
        ) : (
          <View style={styles.cameraOff}>
            <Ionicons name="camera-outline" size={36} color={colors.muted} />
            <Text style={[textStyles.muted, { textAlign: "center" }]}>
              {!online
                ? "Offline — scanning needs internet."
                : permission && !permission.granted
                  ? "Camera access is off. Enable it to scan stickers, or type a code below."
                  : "Preparing camera…"}
            </Text>
            {permission && !permission.canAskAgain && !permission.granted && (
              <Text style={textStyles.small}>
                Allow camera access in your device Settings.
              </Text>
            )}
            {!permission?.granted && permission?.canAskAgain !== false && (
              <PrimaryButton
                label="Allow camera"
                onPress={() => void requestPermission()}
                icon="camera-outline"
              />
            )}
          </View>
        )}
      </View>

      {result && tone && (
        <View style={[styles.resultCard, { backgroundColor: tone.bg }]}>
          <View style={styles.resultTop}>
            <Ionicons name={tone.icon} size={26} color={tone.fg} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.resultAction, { color: tone.fg }]}>
                {actionLabel(result)}
              </Text>
              <Text style={[styles.resultTitle, { color: tone.fg }]}>
                {result.title}
              </Text>
            </View>
          </View>
          {result.code ? (
            <Text style={[styles.resultCode, { color: tone.fg }]}>
              {result.code}
            </Text>
          ) : null}
          <Text style={styles.resultMessage}>{result.message}</Text>
          {result.assetId ? (
            <GhostButton
              label="Open asset"
              icon="cube-outline"
              onPress={() => router.push(`/(app)/assets/${result.assetId}` as never)}
            />
          ) : null}
          {result.kind === "case" && result.caseId ? (
            <GhostButton
              label="View flight cases"
              icon="briefcase-outline"
              onPress={() => router.push("/(app)/cases" as never)}
            />
          ) : null}
          {result.kind === "unit" && result.unitId ? (
            <GhostButton
              label="View numbered units"
              icon="pricetags-outline"
              onPress={() => router.push("/(app)/units" as never)}
            />
          ) : null}
        </View>
      )}

      <Card style={styles.manualCard}>
        <Text style={styles.sectionTitle}>Or type / use a scanner gun</Text>
        <Text style={textStyles.muted}>
          USB/Bluetooth scanners type the code into the field; press Enter to
          submit.
        </Text>
        <Field
          value={manual}
          onChangeText={setManual}
          placeholder="Asset tag, case code or unit code"
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={() => void processCode(manual)}
        />
        <PrimaryButton
          label={busy ? "Checking…" : projectId ? "Check in / out" : "Look up code"}
          icon="arrow-forward-circle-outline"
          onPress={() => void processCode(manual)}
          disabled={!online || !manual.trim()}
          loading={busy}
        />
      </Card>

      {profile && !projectId && (
        <Text style={[textStyles.small, { textAlign: "center" }]}>
          Looking up as {profile.role}. Moving gear needs a project scan from
          an assigned project.
        </Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  modeCard: { gap: spacing.md },
  modeTitle: { fontSize: 14, fontWeight: "600", color: colors.ink },
  cameraWrap: {
    height: 300,
    borderRadius: radius.sheet,
    overflow: "hidden",
    backgroundColor: colors.soft,
    ...floatingShadow,
  },
  camera: { flex: 1 },
  cameraOff: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    gap: spacing.md,
  },
  resultCard: {
    borderRadius: radius.sheet,
    padding: spacing.lg + 2,
    gap: spacing.sm,
    ...shadow,
  },
  resultTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  resultAction: { fontSize: 12, fontWeight: "700", textTransform: "uppercase" },
  resultTitle: { fontSize: 16, fontWeight: "700" },
  resultCode: { fontSize: 14, fontWeight: "700", fontFamily: "Courier" },
  resultMessage: { fontSize: 14, lineHeight: 20, color: colors.ink },
  manualCard: { gap: spacing.md },
  sectionTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
});
