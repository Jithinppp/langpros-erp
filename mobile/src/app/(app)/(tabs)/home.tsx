import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import ProjectRow from "@/components/ProjectRow";
import { Card, ErrorBanner, LoadingView, Screen, Sheet, textStyles } from "@/components/ui";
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
import { colors, floatingShadow, radius, shadow, spacing } from "@/lib/theme";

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
          <Text
            style={styles.emailLine}
            numberOfLines={1}
            ellipsizeMode="middle"
          >
            {user.email}
          </Text>
        </View>
      </View>

      {error && <ErrorBanner message={error} />}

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
          <Card style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroLabel}>
                  {primaryStat?.label ?? "Overview"}
                </Text>
                <Text style={styles.heroValue}>
                  {primaryStat?.value ?? "—"}
                </Text>
                <Text style={styles.heroRole}>{roleLabel(profile.role)}</Text>
              </View>
              <View style={styles.heroIcon}>
                <Ionicons
                  name={primaryStat?.icon ?? "grid-outline"}
                  size={26}
                  color={colors.brand}
                />
              </View>
            </View>
            <Pressable
              onPress={() => router.push("/(app)/(tabs)/scan" as never)}
              disabled={!online}
              style={({ pressed }) => [
                styles.scanButton,
                !online && { opacity: 0.45 },
                pressed && { opacity: 0.85 },
              ]}
            >
              <Ionicons name="scan" size={20} color={colors.onPrimary} />
              <Text style={styles.scanButtonText}>Scan gear</Text>
            </Pressable>
          </Card>

          {secondaryStats.length > 0 && (
            <View style={styles.statsGrid}>
              {secondaryStats.map((card) => (
                <View key={card.label} style={styles.statCard}>
                  <View style={styles.statIcon}>
                    <Ionicons name={card.icon} size={17} color={colors.brand} />
                  </View>
                  <Text style={styles.statValue}>{card.value ?? "—"}</Text>
                  <Text style={styles.statLabel} numberOfLines={2}>
                    {card.label}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.quickRow}>
            {quickLinks.map((link) => (
              <Pressable
                key={link.href}
                onPress={() => router.push(link.href as never)}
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
                style={styles.seeAll}
              >
                <Text style={styles.seeAllText}>See all</Text>
                <Ionicons name="chevron-forward" size={14} color={colors.brand} />
              </Pressable>
            </View>
            {projects.length === 0 ? (
              <Text style={styles.emptyText}>
                {tech ? "No projects assigned to you yet." : "No projects yet."}
              </Text>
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
    width: 52,
    height: 52,
    borderRadius: 999,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: colors.card,
    ...shadow,
  },
  avatarText: { fontSize: 19, fontWeight: "700", color: colors.onPrimary },
  greeting: { fontSize: 12, lineHeight: 16, color: colors.muted },
  emailLine: {
    marginTop: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    color: colors.ink,
  },
  heroCard: {
    borderRadius: 30,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  heroTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  heroLabel: { fontSize: 12, lineHeight: 16, color: colors.muted },
  heroValue: {
    marginTop: 2,
    fontSize: 40,
    lineHeight: 46,
    fontWeight: "700",
    color: colors.ink,
  },
  heroRole: { marginTop: 2, fontSize: 12, lineHeight: 16, color: colors.quiet },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  scanButton: {
    minHeight: 48,
    borderRadius: radius.control,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  scanButtonText: { fontSize: 14, fontWeight: "600", color: colors.onPrimary },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm + 2 },
  statCard: {
    width: "48.5%",
    backgroundColor: colors.card,
    borderRadius: radius.tile,
    padding: spacing.md,
    gap: 5,
    ...shadow,
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: { fontSize: 22, lineHeight: 27, fontWeight: "700", color: colors.ink },
  statLabel: { fontSize: 12, lineHeight: 16, color: colors.muted },
  quickRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  quickItem: {
    flex: 1,
    alignItems: "center",
    gap: 7,
  },
  quickIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    ...floatingShadow,
  },
  quickLabel: { fontSize: 11, lineHeight: 15, fontWeight: "500", color: colors.muted },
  sheetHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md + 2,
    paddingTop: spacing.md + 2,
    paddingBottom: spacing.sm,
  },
  sheetTitle: { fontSize: 15, lineHeight: 20, fontWeight: "600", color: colors.ink },
  seeAll: { flexDirection: "row", alignItems: "center", gap: 2 },
  seeAllText: { fontSize: 12, fontWeight: "600", color: colors.brand },
  emptyText: {
    paddingHorizontal: spacing.md + 2,
    paddingBottom: spacing.lg,
    fontSize: 13,
    color: colors.muted,
  },
});
