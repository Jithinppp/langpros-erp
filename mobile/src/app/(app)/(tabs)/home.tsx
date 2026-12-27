import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import ProjectRow from "@/components/ProjectRow";
import {
  Card,
  EmptyState,
  ErrorBanner,
  PrimaryButton,
  Screen,
  Sheet,
  SkeletonRows,
} from "@/components/ui";
import Text from "@/components/text";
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
import { colors, radius, shadow, spacing } from "@/lib/theme";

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

  const statCards: { label: string; value: number | null }[] = [];
  if (tech) {
    statCards.push({ label: "My jobs", value: stats?.assignedProjects ?? null });
  }
  if (pm) {
    statCards.push({ label: "Active projects", value: stats?.activeProjects ?? null });
    statCards.push({ label: "Assigned to me", value: stats?.assignedProjects ?? null });
  }
  if (inv) {
    statCards.push({ label: "Assets", value: stats?.assets ?? null });
    statCards.push({ label: "Kits", value: stats?.kits ?? null });
    statCards.push({ label: "Numbered units", value: stats?.units ?? null });
    statCards.push({ label: "Flight cases", value: stats?.cases ?? null });
  }
  const tileWidth = statCards.length === 1 ? "100%" : "47.5%";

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
            title="You're offline"
            hint="Connect to the internet to load your dashboard."
          />
        </Card>
      ) : (
        <>
          {statCards.length > 0 && (
            <View style={styles.tileGrid}>
              {statCards.map((card) => (
                <View key={card.label} style={[styles.tile, { width: tileWidth }]}>
                  <Text style={styles.tileLabel}>{card.label}</Text>
                  <Text style={styles.tileValue}>{card.value ?? "—"}</Text>
                </View>
              ))}
            </View>
          )}

          <PrimaryButton
            label="Scan gear"
            icon="scan-outline"
            disabled={!online}
            onPress={() => router.push("/(app)/(tabs)/scan" as never)}
          />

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
                  <Ionicons name={link.icon} size={20} color={colors.brand} />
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
                projects.map((project) => (
                  <ProjectRow
                    key={project.id}
                    project={project}
                    assigned={assignedIds.has(project.id) && profile.role === "TECH"}
                    past={!ACTIVE_STATUSES.includes(project.status)}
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
    paddingTop: spacing.xs,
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
  avatarText: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.brand,
  },
  greeting: {
    fontSize: 32,
    lineHeight: 36,
    fontWeight: "300",
    color: colors.ink,
  },
  email: {
    fontSize: 13,
    lineHeight: 17,
    color: colors.muted,
  },
  tileGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  tile: {
    minHeight: 92,
    justifyContent: "space-between",
    gap: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.tile,
    padding: spacing.lg,
    ...shadow,
  },
  tileLabel: {
    fontSize: 13,
    lineHeight: 17,
    color: colors.muted,
  },
  tileValue: {
    fontSize: 28,
    lineHeight: 32,
    fontWeight: "500",
    letterSpacing: -0.98,
    fontVariant: ["tabular-nums"],
    color: colors.ink,
  },
  quickRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  quickItem: {
    flex: 1,
    alignItems: "center",
    gap: 6,
    minHeight: 64,
  },
  quickIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    ...shadow,
  },
  quickLabel: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: spacing.sm,
  },
  sectionTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500",
    color: colors.ink,
  },
  seeMore: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.link,
  },
});
