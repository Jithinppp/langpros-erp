import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import ProjectRow from "@/components/ProjectRow";
import { Card, EmptyState, ErrorBanner, Screen, Sheet, SkeletonRows } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import {
  fetchAssignedProjectIds,
  fetchAssignedProjects,
  fetchDashboardStats,
  fetchProjects,
  type DashboardStats,
  type ProjectSummary,
} from "@/lib/data";
import { isInvLike, isPmLike, isTech } from "@/lib/roles";
import { useOnline } from "@/lib/network";
import { colors, shadow, spacing } from "@/lib/theme";

const ACTIVE_STATUSES = ["draft", "confirmed", "prep", "on_site"];

export default function HomeScreen() {
  const { profile, user } = useAuth();
  const online = useOnline();
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [assignedIds, setAssignedIds] = useState<Set<string>>(new Set());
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
      const [nextStats, nextProjects, ids] = await Promise.all([
        fetchDashboardStats(profile.role, user.id),
        isTech(profile.role) ? fetchAssignedProjects(user.id) : fetchProjects(),
        fetchAssignedProjectIds(user.id),
      ]);
      setStats(nextStats);
      const ordered = [...nextProjects].sort((a, b) => {
        const aActive = ACTIVE_STATUSES.includes(a.status) ? 0 : 1;
        const bActive = ACTIVE_STATUSES.includes(b.status) ? 0 : 1;
        return aActive - bActive;
      });
      setProjects(ordered.slice(0, 4));
      setAssignedIds(ids);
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
  const initial = (profile.full_name?.trim() || user.email || "U")
    .slice(0, 1)
    .toUpperCase();
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const inv = isInvLike(profile.role);
  const pm = isPmLike(profile.role);
  const tech = isTech(profile.role);

  const statCards: {
    label: string;
    value: number | null;
    icon: keyof typeof Ionicons.glyphMap;
  }[] = [];
  if (tech) {
    statCards.push({ label: "My jobs", value: stats?.assignedProjects ?? null, icon: "briefcase-outline" });
  }
  if (pm) {
    statCards.push({ label: "Active projects", value: stats?.activeProjects ?? null, icon: "layers-outline" });
    statCards.push({ label: "Assigned to me", value: stats?.assignedProjects ?? null, icon: "person-outline" });
  }
  if (inv) {
    statCards.push({ label: "Assets", value: stats?.assets ?? null, icon: "cube-outline" });
    statCards.push({ label: "Kits", value: stats?.kits ?? null, icon: "albums-outline" });
    statCards.push({ label: "Numbered units", value: stats?.units ?? null, icon: "pricetags-outline" });
    statCards.push({ label: "Flight cases", value: stats?.cases ?? null, icon: "business-outline" });
  }
  const primaryStat = statCards[0];
  const secondaryStats = statCards.slice(1);

  const quickLinks = [
    { label: "Assets", icon: "cube-outline" as const, href: "/(app)/assets" },
    { label: "Kits", icon: "albums-outline" as const, href: "/(app)/kits" },
    { label: "Units", icon: "pricetags-outline" as const, href: "/(app)/units" },
    { label: "Cases", icon: "briefcase-outline" as const, href: "/(app)/cases" },
  ];

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <View style={styles.topBar}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.greeting} numberOfLines={1}>
            {greeting}
          </Text>
          <Text style={styles.email} numberOfLines={1} ellipsizeMode="middle">
            {user.email}
          </Text>
        </View>
      </View>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <SkeletonRows count={4} />
      ) : !online && !stats ? (
        <Card>
          <EmptyState
            icon="cloud-offline-outline"
            title="You're offline"
            hint="Connect to the internet to load your dashboard."
          />
        </Card>
      ) : (
        <>
          <Card style={styles.summaryCard}>
            <View style={styles.summaryTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.statLabel}>{primaryStat?.label ?? "Overview"}</Text>
                <Text style={styles.primaryValue}>{primaryStat?.value ?? "—"}</Text>
              </View>
              <View style={styles.summaryIcon}>
                <Ionicons
                  name={primaryStat?.icon ?? "grid-outline"}
                  size={24}
                  color={colors.ink}
                />
              </View>
            </View>

            {secondaryStats.length > 0 && (
              <View style={styles.secondaryGrid}>
                {secondaryStats.map((card) => (
                  <View key={card.label} style={styles.secondaryItem}>
                    <Text style={styles.secondaryValue}>{card.value ?? "—"}</Text>
                    <Text style={styles.statLabel} numberOfLines={1}>
                      {card.label}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </Card>

          <Pressable
            onPress={() => router.push("/(app)/(tabs)/scan" as never)}
            disabled={!online}
            accessibilityRole="button"
            accessibilityLabel="Scan gear"
            style={({ pressed }) => [
              styles.scanButton,
              !online && { opacity: 0.45 },
              pressed && { opacity: 0.85 },
            ]}
          >
            <Ionicons name="scan-outline" size={19} color={colors.white} />
            <Text style={styles.scanButtonText}>Scan gear</Text>
          </Pressable>

          <View style={styles.quickRow}>
            {quickLinks.map((link) => (
              <Pressable
                key={link.href}
                onPress={() => router.push(link.href as never)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${link.label}`}
                style={({ pressed }) => [styles.quickItem, pressed && { opacity: 0.6 }]}
              >
                <View style={styles.quickIcon}>
                  <Ionicons name={link.icon} size={21} color={colors.brand} />
                </View>
                <Text style={styles.quickLabel}>{link.label}</Text>
              </Pressable>
            ))}
          </View>

          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {tech ? "My projects" : "Recent projects"}
              </Text>
              <Pressable
                onPress={() => router.push("/(app)/(tabs)/projects" as never)}
                accessibilityRole="button"
                accessibilityLabel="See all projects"
                hitSlop={10}
              >
                <Text style={styles.seeMore}>See all</Text>
              </Pressable>
            </View>
            <Sheet>
              {projects.length === 0 ? (
                <EmptyState
                  icon="briefcase-outline"
                  title={tech ? "No projects assigned yet" : "No projects yet"}
                  hint={
                    tech
                      ? "Your project manager will assign you to jobs."
                      : "Create your first project in the web app."
                  }
                  actionLabel="View projects"
                  onAction={() => router.push("/(app)/(tabs)/projects" as never)}
                />
              ) : (
                projects.map((project, index) => (
                  <ProjectRow
                    key={project.id}
                    project={project}
                    assigned={assignedIds.has(project.id) && profile.role === "TECH"}
                    past={!ACTIVE_STATUSES.includes(project.status)}
                    last={index === projects.length - 1}
                    onPress={() => router.push(`/(app)/projects/${project.id}` as never)}
                  />
                ))
              )}
            </Sheet>
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingTop: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.brandSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 20, fontWeight: "700", color: colors.brand },
  greeting: { fontSize: 12, lineHeight: 16, color: colors.muted },
  email: { marginTop: 1, fontSize: 14, lineHeight: 18, fontWeight: "700", color: colors.ink },
  summaryCard: { gap: spacing.md, backgroundColor: colors.ink },
  summaryTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  statLabel: { fontSize: 12, lineHeight: 16, color: "#B8B8B0" },
  primaryValue: {
    marginTop: 2,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: "700",
    color: colors.ink,
  },
  summaryIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.lime,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.16)",
  },
  secondaryItem: { width: "50%", gap: 2 },
  secondaryValue: { fontSize: 20, lineHeight: 25, fontWeight: "700", color: colors.ink },
  scanButton: {
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: colors.ink,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  scanButtonText: { fontSize: 14, fontWeight: "700", color: colors.onPrimary },
  quickRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  quickItem: { flex: 1, alignItems: "center", gap: spacing.xs, minHeight: 64 },
  quickIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    ...shadow,
  },
  quickLabel: { fontSize: 12, lineHeight: 16, color: colors.muted },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: spacing.sm,
  },
  sectionTitle: { fontSize: 14, lineHeight: 18, fontWeight: "700", color: colors.ink },
  seeMore: { fontSize: 12, lineHeight: 16, fontWeight: "700", color: colors.brand },
});
