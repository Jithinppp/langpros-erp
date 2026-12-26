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
import { isInvLike, isPmLike, isTech, roleLabel } from "@/lib/roles";
import { useOnline } from "@/lib/network";
import { colors, spacing } from "@/lib/theme";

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
      setProjects(ordered.slice(0, 3));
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
      <View style={styles.homeHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.greeting} numberOfLines={1}>
            {greeting}
          </Text>
          <Text style={styles.emailLine} numberOfLines={1} ellipsizeMode="middle">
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
          <View style={styles.hero}>
            <Text style={styles.heroLabel}>{primaryStat?.label ?? "Overview"}</Text>
            <Text style={styles.heroValue}>{primaryStat?.value ?? "—"}</Text>
            <Text style={styles.heroRole}>{roleLabel(profile.role)}</Text>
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
              <Ionicons name="scan-outline" size={19} color={colors.onPrimary} />
              <Text style={styles.scanButtonText}>Scan gear</Text>
            </Pressable>
          </View>

          {secondaryStats.length > 0 && (
            <View style={styles.statsList}>
              {secondaryStats.map((card, index) => (
                <View
                  key={card.label}
                  style={[
                    styles.statRow,
                    index === secondaryStats.length - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <View style={styles.statLabelWrap}>
                    <Ionicons name={card.icon} size={17} color={colors.muted} />
                    <Text style={styles.statLabel}>{card.label}</Text>
                  </View>
                  <Text style={styles.statValue}>{card.value ?? "—"}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.quickRow}>
            {quickLinks.map((link) => (
              <Pressable
                key={link.href}
                onPress={() => router.push(link.href as never)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${link.label}`}
                style={({ pressed }) => [styles.quickItem, pressed && { opacity: 0.7 }]}
              >
                <View style={styles.quickIcon}>
                  <Ionicons name={link.icon} size={21} color={colors.ink} />
                </View>
                <Text style={styles.quickLabel}>{link.label}</Text>
              </Pressable>
            ))}
          </View>

          <Sheet>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>
                {tech ? "My projects" : "Recent projects"}
              </Text>
              <Pressable
                onPress={() => router.push("/(app)/(tabs)/projects" as never)}
                accessibilityRole="button"
                accessibilityLabel="See all projects"
                style={styles.seeAll}
              >
                <Text style={styles.seeAllText}>See all</Text>
                <Ionicons name="chevron-forward" size={14} color={colors.brand} />
              </Pressable>
            </View>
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
        </>
      )}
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
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 20, fontWeight: "700", color: colors.onPrimary },
  greeting: { fontSize: 12, lineHeight: 16, color: colors.muted },
  emailLine: {
    marginTop: 1,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "400",
    color: colors.ink,
  },
  hero: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
    gap: 2,
  },
  heroLabel: { fontSize: 12, lineHeight: 16, color: colors.muted },
  heroValue: { fontSize: 36, lineHeight: 46, fontWeight: "700", color: colors.ink },
  heroRole: { fontSize: 12, lineHeight: 16, color: colors.quiet, marginBottom: spacing.md },
  scanButton: {
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  scanButtonText: { fontSize: 14, fontWeight: "700", color: colors.onPrimary },
  statsList: {
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  statRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  statLabelWrap: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  statLabel: { fontSize: 14, color: colors.muted },
  statValue: { fontSize: 20, fontWeight: "700", color: colors.ink },
  quickRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  quickItem: { flex: 1, alignItems: "center", gap: spacing.sm },
  quickIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  quickLabel: { fontSize: 12, lineHeight: 15, fontWeight: "400", color: colors.muted },
  sheetHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  sheetTitle: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: colors.ink },
  seeAll: { flexDirection: "row", alignItems: "center", gap: 2 },
  seeAllText: { fontSize: 12, fontWeight: "700", color: colors.brand },
});
