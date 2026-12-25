import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { Card, ErrorBanner, GhostButton, LoadingView, PageHeader, Pill, Screen, StatusPill, textStyles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import {
  fetchAssignedProjects,
  fetchDashboardStats,
  fetchProjects,
  type DashboardStats,
  type ProjectSummary,
} from "@/lib/data";
import { formatWhen } from "@/lib/format";
import { isInvLike, isPmLike, isTech, roleLabel, roleSummary } from "@/lib/roles";
import { colors, radius, spacing } from "@/lib/theme";

const ACTIVE_STATUSES = ["draft", "confirmed", "prep", "on_site"];

export default function HomeScreen() {
  const { profile, user, signOut } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profile || !user) return;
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
  }, [profile, user]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!profile || !user) return null;
  const firstName = (profile.full_name ?? user.email ?? "there").split(" ")[0];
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
      <PageHeader
        title={`Hi, ${firstName}`}
        subtitle={`${roleLabel(profile.role)} · ${roleSummary(profile.role)}`}
        right={<Pill label={profile.role} tone="brand" />}
      />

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
          style={({ pressed }) => [styles.scanButton, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="scan" size={22} color={colors.onPrimary} />
          <Text style={styles.scanButtonText}>Open scanner</Text>
        </Pressable>
      </Card>

      {loading ? (
        <LoadingView label="Loading overview…" />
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
