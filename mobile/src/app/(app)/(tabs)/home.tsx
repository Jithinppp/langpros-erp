import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { Card, ErrorBanner, GhostButton, LoadingView, Screen, StatusPill, textStyles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import {
  fetchAssignedProjects,
  fetchDashboardStats,
  fetchProjects,
  type DashboardStats,
  type ProjectSummary,
} from "@/lib/data";
import { formatWhen } from "@/lib/format";
import { isInvLike, isPmLike, isTech } from "@/lib/roles";
import { useOnline } from "@/lib/network";
import { colors, radius, spacing } from "@/lib/theme";

const ACTIVE_STATUSES = ["draft", "confirmed", "prep", "on_site"];

export default function HomeScreen() {
  const { profile, user, signOut } = useAuth();
  const online = useOnline();
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profile || !user) return;
    if (!online) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [nextStats, nextProjects] = await Promise.all([
        fetchDashboardStats(profile.role, user.id),
        isTech(profile.role)
          ? fetchAssignedProjects(user.id)
          : fetchProjects(),
      ]);
      setStats(nextStats);
      const ordered = [...nextProjects].sort((a, b) => {
        const aActive = ACTIVE_STATUSES.includes(a.status) ? 0 : 1;
        const bActive = ACTIVE_STATUSES.includes(b.status) ? 0 : 1;
        return aActive - bActive;
      });
      setProjects(ordered.slice(0, 4));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your dashboard.");
    } finally {
      setLoading(false);
    }
  }, [profile, user, online]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!profile || !user) return null;
  const displayName = profile.full_name?.trim() || "Welcome";
  const initial = (profile.full_name?.trim() || user.email || "U")
    .slice(0, 1)
    .toUpperCase();
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const inv = isInvLike(profile.role);
  const pm = isPmLike(profile.role);
  const tech = isTech(profile.role);

  const statCards: { label: string; value: number | null }[] = [
    tech && { label: "My jobs", value: stats?.assignedProjects ?? null },
    pm && { label: "Active projects", value: stats?.activeProjects ?? null },
    pm && { label: "Assigned projects", value: stats?.assignedProjects ?? null },
    inv && { label: "Assets", value: stats?.assets ?? null },
    inv && { label: "Kits", value: stats?.kits ?? null },
    inv && { label: "Numbered units", value: stats?.units ?? null },
    inv && { label: "Flight cases", value: stats?.cases ?? null },
  ].filter((item): item is { label: string; value: number | null } => Boolean(item));

  const quickLinks = [
    { label: "Assets", icon: "cube-outline" as const, href: "/(app)/assets" },
    { label: "Kits", icon: "albums-outline" as const, href: "/(app)/kits" },
    { label: "Numbered units", icon: "pricetags-outline" as const, href: "/(app)/units" },
    { label: "Flight cases", icon: "briefcase-outline" as const, href: "/(app)/cases" },
  ];

  return (
    <Screen>
      <View style={styles.homeHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting}>{greeting}</Text>
          <Text style={styles.userName} numberOfLines={1}>
            {displayName}
          </Text>
          <Text style={styles.emailLine} numberOfLines={1}>
            {user.email}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push("/(app)/(tabs)/scan" as never)}
          disabled={!online}
          style={({ pressed }) => [
            styles.headerAction,
            !online && { opacity: 0.45 },
            pressed && { opacity: 0.8 },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Open scanner"
        >
          <Ionicons name="scan-outline" size={22} color={colors.ink} />
        </Pressable>
      </View>

      {error && <ErrorBanner message={error} />}

      <Card style={styles.scanCard}>
        <View style={styles.scanCopy}>
          <Text style={styles.scanTitle}>Scan QR / barcode</Text>
          <Text style={textStyles.muted}>
            {tech || inv
              ? "Move gear on a project, or look up any asset, case or unit."
              : "Look up any asset, flight case or numbered unit."}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push("/(app)/(tabs)/scan")}
          disabled={!online}
          style={({ pressed }) => [
            styles.scanButton,
            !online && { opacity: 0.45 },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Ionicons name="scan" size={22} color={colors.onPrimary} />
          <Text style={styles.scanButtonText}>Open scanner</Text>
        </Pressable>
      </Card>

      {loading ? (
        <LoadingView label="Loading overview…" />
      ) : !online && !stats ? (
        <Card>
          <Text style={textStyles.muted}>
            Connect to the internet to load your dashboard.
          </Text>
        </Card>
      ) : (
        <>
          {statCards.length > 0 && (
            <View style={styles.statsGrid}>
              {statCards.map((card) => (
                <View key={card.label} style={styles.statCard}>
                  <Text style={styles.statValue}>{card.value ?? "—"}</Text>
                  <Text style={textStyles.small}>{card.label}</Text>
                </View>
              ))}
            </View>
          )}

          <View>
            <Text style={styles.sectionTitle}>Gear</Text>
            <View style={styles.linksGrid}>
              {quickLinks.map((link) => (
                <Pressable
                  key={link.href}
                  onPress={() => router.push(link.href as never)}
                  style={({ pressed }) => [styles.linkCard, pressed && { opacity: 0.8 }]}
                >
                  <Ionicons name={link.icon} size={22} color={colors.brand} />
                  <Text style={styles.linkLabel}>{link.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {tech ? "My projects" : "Recent projects"}
              </Text>
              <Text style={textStyles.small}>{projects.length} shown</Text>
            </View>
            {projects.length === 0 ? (
              <Card>
                <Text style={textStyles.muted}>
                  {tech
                    ? "No projects assigned to you yet."
                    : "No projects yet."}
                </Text>
              </Card>
            ) : (
              <View style={styles.projectList}>
                {projects.map((project) => (
                  <Card
                    key={project.id}
                    onPress={() => router.push(`/(app)/projects/${project.id}` as never)}
                  >
                    <View style={styles.projectTop}>
                      <Text style={styles.jobId}>{project.job_id}</Text>
                      <StatusPill status={project.status} />
                    </View>
                    <Text style={styles.projectName}>
                      {project.event_name ?? project.clients?.name ?? "Untitled project"}
                    </Text>
                    <Text style={textStyles.muted}>
                      {[
                        project.clients?.name,
                        project.venues?.name ?? project.venue,
                        formatWhen(project.load_in_date ?? project.event_start_date),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                  </Card>
                ))}
              </View>
            )}
            <GhostButton
              label="View all projects"
              onPress={() => router.push("/(app)/(tabs)/projects")}
              style={{ marginTop: spacing.md }}
            />
          </View>
        </>
      )}

      <GhostButton label="Sign out" icon="log-out-outline" onPress={() => void signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  homeHeader: {
    paddingTop: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 999,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 20, fontWeight: "700", color: colors.onPrimary },
  greeting: { fontSize: 13, lineHeight: 18, color: colors.muted },
  userName: { fontSize: 24, lineHeight: 29, fontWeight: "700", color: colors.ink },
  emailLine: {
    marginTop: 2,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "400",
    color: colors.quiet,
  },
  headerAction: {
    width: 46,
    height: 46,
    borderRadius: 999,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  scanCard: { gap: spacing.lg },
  scanCopy: { gap: 4 },
  scanTitle: { fontSize: 18, fontWeight: "600", color: colors.ink },
  scanButton: {
    minHeight: 50,
    borderRadius: radius.control,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  scanButtonText: { fontSize: 15, fontWeight: "600", color: colors.onPrimary },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  statCard: {
    width: "47%",
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: spacing.lg,
    gap: 4,
  },
  statValue: { fontSize: 26, fontWeight: "600", color: colors.ink },
  sectionTitle: { fontSize: 15, fontWeight: "600", color: colors.ink, marginBottom: spacing.sm },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  linksGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  linkCard: {
    width: "47%",
    minHeight: 82,
    backgroundColor: colors.card,
    borderRadius: radius.tile,
    padding: spacing.lg,
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  linkLabel: { fontSize: 13, fontWeight: "600", color: colors.ink },
  projectList: { gap: spacing.md },
  projectTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  jobId: { fontSize: 12, fontWeight: "600", color: colors.brand },
  projectName: {
    marginTop: spacing.sm,
    marginBottom: 4,
    fontSize: 15,
    fontWeight: "600",
    color: colors.ink,
  },
});
