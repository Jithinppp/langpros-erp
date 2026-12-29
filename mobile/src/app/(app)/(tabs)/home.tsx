import { useRefreshHandler } from "@/lib/refresh";
import FeatureGate from "@/components/FeatureGate";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import AccountHeader from "@/components/AccountHeader";
import { HomeSkeleton } from "@/components/skeletons";
import ProjectCard from "@/components/ProjectCard";
import {
  Card,
  EmptyState,
  ErrorBanner,
  Screen,
} from "@/components/ui";
import Text from "@/components/text";
import { useAuth } from "@/lib/auth";
import {
  fetchAssignedProjects,
  fetchDashboardStats,
  fetchProjects,
  type DashboardStats,
  type ProjectSummary,
} from "@/lib/data";
import { isInvLike, isPmLike, isTech } from "@/lib/roles";
import { useOnline } from "@/lib/network";
import { rememberProject } from "@/lib/project-cache";
import { chartColors, colors, radius, shadow, spacing } from "@/lib/theme";

const ACTIVE_STATUSES = ["draft", "confirmed", "prep", "on_site"];

const STAT_LINKS: Record<string, string> = {
  Assets: "/(app)/(tabs)/assets",
  Kits: "/(app)/kits",
  "Numbered units": "/(app)/units",
  "Flight cases": "/(app)/cases",
  "Active projects": "/(app)/(tabs)/projects",
  "Assigned to me": "/(app)/(tabs)/projects",
  "My jobs": "/(app)/(tabs)/projects",
};

function formatCount(value: number | null | undefined): string {
  return typeof value === "number" ? value.toLocaleString() : "—";
}

function HomeScreenContent() {
  const { profile, user, isFeatureEnabled } = useAuth();
  const online = useOnline();
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canProjects = isFeatureEnabled("projects");
  const load = useCallback(async (isRefresh = false) => {
    if (!profile || !user) return;
    if (!online) {
      setLoading(false);
      return;
    }
    if (!isRefresh) setLoading(true);
    setError(null);
    try {
      const [nextStats, nextProjects] = await Promise.all([
        fetchDashboardStats(profile.role, user.id),
        canProjects
          ? isTech(profile.role)
            ? fetchAssignedProjects(user.id)
            : fetchProjects()
          : Promise.resolve([]),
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
  }, [profile, user, online, canProjects]);

  useEffect(() => {
    void load();
  }, [load]);
  const refresh = useCallback(() => load(true), [load]);
  useRefreshHandler(refresh);

  if (!profile || !user) return null;
  const displayName =
    profile.full_name?.trim() || user.email?.split("@")[0] || "there";
  const initial = displayName.slice(0, 1).toUpperCase();
  const inv = isInvLike(profile.role);
  const pm = isPmLike(profile.role);
  const tech = isTech(profile.role);

  const statCards: { label: string; value: number | null }[] = [];
  if (tech && canProjects) {
    statCards.push({ label: "My jobs", value: stats?.assignedProjects ?? null });
  }
  if (pm && canProjects) {
    statCards.push({ label: "Active projects", value: stats?.activeProjects ?? null });
    statCards.push({ label: "Assigned to me", value: stats?.assignedProjects ?? null });
  }
  const inventoryCards = [
    { label: "Assets", feature: "assets", value: stats?.assets ?? null },
    { label: "Kits", feature: "kits", value: stats?.kits ?? null },
    { label: "Numbered units", feature: "units", value: stats?.units ?? null },
    { label: "Flight cases", feature: "cases", value: stats?.cases ?? null },
  ].filter((card) => isFeatureEnabled(card.feature));
  statCards.push(
    ...inventoryCards.map(({ label, value }) => ({ label, value })),
  );

  const statItems = statCards.map((card, index) => ({
    ...card,
    color: chartColors[index % chartColors.length],
    href: STAT_LINKS[card.label],
  }));
  const hero = statItems[0];
  const total = statItems.reduce((sum, item) => sum + (item.value ?? 0), 0);
  const summaryTitle =
    inv && pm
      ? "Operations summary"
      : inv
        ? "Inventory summary"
        : pm
          ? "Projects summary"
          : "My work summary";

  return (
    <Screen contentStyle={{ gap: spacing.xl }}>
      <View style={styles.headerBlock}>
        <AccountHeader
          displayName={displayName}
          initial={initial}
          onSearch={() => router.push("/(app)/(tabs)/projects" as never)}
          onCalendar={
            isFeatureEnabled("calendar")
              ? () => router.push("/(app)/calendar" as never)
              : undefined
          }
        />
        <Text style={styles.pageTitle}>Your{"\n"}Dashboard</Text>
      </View>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <HomeSkeleton />
      ) : !online && !stats ? (
        <Card>
          <EmptyState
            title="You're offline"
            hint="Connect to the internet to load your dashboard."
          />
        </Card>
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.statsScroll}
            contentContainerStyle={styles.statsContent}
          >
            {statItems.map((item) => (
              <Pressable
                key={item.label}
                onPress={() => router.push(item.href as never)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${item.label}: ${formatCount(item.value)}`}
                style={({ pressed }) => [styles.statPill, pressed && { opacity: 0.8 }]}
              >
                <Text style={styles.statValue}>{formatCount(item.value)}</Text>
                <Text style={styles.statLabel}>{item.label}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <Card style={styles.summaryCard}>
            <View style={styles.summaryHeader}>
              <Text style={styles.summaryTitle}>{summaryTitle}</Text>
              <Ionicons name="code-outline" size={18} color={colors.ink} />
            </View>

            <View style={styles.summaryBody}>
              <View style={styles.summaryHero}>
                <Text style={styles.heroValue}>{formatCount(hero?.value)}</Text>
                <Text style={styles.heroLabel} numberOfLines={2}>
                  {hero?.label ?? "Overview"}
                </Text>
              </View>
              <View style={styles.legend}>
                {statItems.map((item) => (
                  <View key={item.label} style={styles.legendItem}>
                    <View style={[styles.dot, { backgroundColor: item.color }]} />
                    <Text style={styles.legendLabel} numberOfLines={1}>
                      {item.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.chart}>
              {total > 0 ? (
                <>
                  <View style={styles.barTrack}>
                    {statItems
                      .filter((item) => (item.value ?? 0) > 0)
                      .map((item, index, segments) => (
                        <View
                          key={item.label}
                          style={[
                            styles.barSegment,
                            index === 0 && styles.barStart,
                            index === segments.length - 1 && styles.barEnd,
                            {
                              flex: item.value ?? 0,
                              backgroundColor: item.color,
                            },
                          ]}
                        />
                      ))}
                  </View>
                  <View style={styles.pctRow}>
                    {statItems
                      .filter((item) => (item.value ?? 0) > 0)
                      .map((item) => {
                        const pct = Math.round(((item.value ?? 0) / total) * 100);
                        return (
                          <View
                            key={item.label}
                            style={[styles.pctCell, { flex: item.value ?? 0 }]}
                          >
                            {pct >= 8 ? (
                              <Text style={styles.pctText}>{pct}%</Text>
                            ) : null}
                          </View>
                        );
                      })}
                  </View>
                </>
              ) : (
                <View style={styles.barEmpty} />
              )}
            </View>
          </Card>

          {canProjects && (
          <View style={styles.tasksSection}>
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
            {projects.length === 0 ? (
              <View style={styles.emptyCard}>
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
              </View>
            ) : (
              projects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  past={!ACTIVE_STATUSES.includes(project.status)}
                  onPress={() => {
                    rememberProject(project, tech ? true : undefined);
                    router.push(`/(app)/projects/${project.id}` as never);
                  }}
                />
              ))
            )}
          </View>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerBlock: {
    gap: spacing.xxl,
  },
  pageTitle: {
    fontSize: 32,
    lineHeight: 36,
    fontWeight: "300",
    color: colors.ink,
  },
  statsScroll: {
    marginHorizontal: -spacing.md,
  },
  statsContent: {
    paddingHorizontal: spacing.md,
    paddingVertical: 2,
    gap: spacing.md,
  },
  statPill: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.control,
    backgroundColor: colors.card,
    ...shadow,
  },
  statValue: {
    fontSize: 26,
    lineHeight: 30,
    fontWeight: "300",
    color: colors.inkBlack,
    fontVariant: ["tabular-nums"],
  },
  statLabel: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 17,
    color: colors.ink,
  },
  summaryCard: {
    gap: spacing.lg,
  },
  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  summaryTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500",
    color: colors.ink,
  },
  summaryBody: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.lg,
  },
  summaryHero: {
    minWidth: 92,
    gap: 2,
  },
  heroValue: {
    fontSize: 36,
    lineHeight: 40,
    fontWeight: "300",
    color: colors.inkBlack,
    fontVariant: ["tabular-nums"],
  },
  heroLabel: {
    fontSize: 13,
    lineHeight: 17,
    color: colors.muted,
  },
  legend: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 10,
    paddingTop: 4,
  },
  legendItem: {
    width: "50%",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingRight: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  chart: {
    paddingTop: spacing.xs,
  },
  barTrack: {
    height: 14,
    flexDirection: "row",
    alignItems: "stretch",
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: colors.soft,
  },
  barEmpty: {
    height: 14,
    borderRadius: 999,
    backgroundColor: colors.soft,
  },
  barSegment: {
    minWidth: 6,
  },
  barStart: {
    borderTopLeftRadius: 999,
    borderBottomLeftRadius: 999,
  },
  barEnd: {
    borderTopRightRadius: 999,
    borderBottomRightRadius: 999,
  },
  pctRow: {
    flexDirection: "row",
    marginTop: spacing.sm,
  },
  pctCell: {
    minWidth: 0,
    alignItems: "center",
    overflow: "hidden",
  },
  pctText: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
    fontVariant: ["tabular-nums"],
  },
  tasksSection: {
    backgroundColor: colors.panel,
    borderRadius: radius.card,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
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
  emptyCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    ...shadow,
  },
});


export default function HomeScreen() {
  return (
    <FeatureGate feature="dashboard">
      <HomeScreenContent />
    </FeatureGate>
  );
}
