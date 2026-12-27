import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import ProjectRow from "@/components/ProjectRow";
import { EmptyState, ErrorBanner, Screen, Sheet, SkeletonRows } from "@/components/ui";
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
import { colors, spacing, surfaceRadius } from "@/lib/theme";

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

  const quickLinks = [
    { label: "Assets", icon: "cube-outline" as const, href: "/(app)/assets", value: inv ? stats?.assets : null },
    { label: "Kits", icon: "albums-outline" as const, href: "/(app)/kits", value: inv ? stats?.kits : null },
    { label: "Units", icon: "pricetags-outline" as const, href: "/(app)/units", value: inv ? stats?.units : null },
    { label: "Cases", icon: "briefcase-outline" as const, href: "/(app)/cases", value: inv ? stats?.cases : null },
  ];

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.push("/(app)/(tabs)/profile" as never)}
          accessibilityRole="button"
          accessibilityLabel="Open profile"
          style={styles.avatar}
        >
          <Text style={styles.avatarText}>{initial}</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push("/(app)/(tabs)/profile" as never)}
          accessibilityRole="button"
          accessibilityLabel={`Account role ${roleLabel(profile.role)}`}
          style={styles.accountPill}
        >
          <View style={styles.accountDot} />
          <Text style={styles.accountText} numberOfLines={1}>
            {roleLabel(profile.role)}
          </Text>
          <Ionicons name="chevron-down" size={14} color={colors.muted} />
        </Pressable>
        <Pressable
          onPress={() => router.push("/(app)/(tabs)/scan" as never)}
          disabled={!online}
          accessibilityRole="button"
          accessibilityLabel="Open scanner"
          hitSlop={10}
          style={styles.topAction}
        >
          <Ionicons name="scan-outline" size={24} color={colors.ink} />
        </Pressable>
      </View>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <SkeletonRows count={4} />
      ) : !online && !stats ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="You're offline"
          hint="Connect to the internet to load your dashboard."
        />
      ) : (
        <>
          <View style={styles.heroCard}>
            <Text style={styles.heroLabel}>{primaryStat?.label ?? "Overview"}</Text>
            <Text style={styles.heroValue}>{primaryStat?.value ?? "—"}</Text>
            <View style={styles.heroMeta}>
              <View style={styles.heroPill}>
                <Ionicons
                  name={primaryStat?.icon ?? "sparkles-outline"}
                  size={13}
                  color={colors.ink}
                />
                <Text style={styles.heroPillText}>{roleLabel(profile.role)}</Text>
              </View>
              <Text style={styles.heroHint}>Live gear overview</Text>
            </View>
          </View>

          <View style={styles.actionsRow}>
            {quickLinks.map((link) => (
              <Pressable
                key={link.href}
                onPress={() => router.push(link.href as never)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${link.label}`}
                style={({ pressed }) => [styles.actionItem, pressed && { opacity: 0.6 }]}
              >
                <View style={styles.actionIcon}>
                  <Ionicons name={link.icon} size={23} color={colors.ink} />
                </View>
                <Text style={styles.actionLabel}>{link.label}</Text>
                {link.value != null ? (
                  <Text style={styles.actionValue}>{link.value.toLocaleString()}</Text>
                ) : null}
              </Pressable>
            ))}
          </View>

          <Pressable
            onPress={() => router.push("/(app)/(tabs)/scan" as never)}
            disabled={!online}
            accessibilityRole="button"
            accessibilityLabel="Scan gear"
            style={({ pressed }) => [
              styles.featureCard,
              !online && { opacity: 0.45 },
              pressed && { opacity: 0.85 },
            ]}
          >
            <View style={styles.featureIcon}>
              <Ionicons name="scan-outline" size={25} color={colors.brand} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.featureTitle}>Scan gear</Text>
              <Text style={styles.featureSub}>
                Check items in and out in seconds with your camera or scanner.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.primary} />
          </Pressable>

          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {tech ? "My recent projects" : "Recent projects"}
              </Text>
              <Pressable
                onPress={() => router.push("/(app)/(tabs)/projects" as never)}
                accessibilityRole="button"
                accessibilityLabel="See all projects"
                hitSlop={10}
              >
                <Text style={styles.seeMore}>See more</Text>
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
    justifyContent: "space-between",
    gap: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 20, fontWeight: "800", color: colors.ink },
  accountPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    minHeight: 44,
    maxWidth: "58%",
  },
  accountDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.positive,
  },
  accountText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "800",
    color: colors.ink,
    flexShrink: 1,
  },
  topAction: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  heroCard: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: surfaceRadius,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: 4,
  },
  heroLabel: { fontSize: 14, lineHeight: 18, color: colors.ink },
  heroValue: {
    fontSize: 36,
    lineHeight: 44,
    fontWeight: "800",
    color: colors.ink,
    letterSpacing: -0.5,
  },
  heroMeta: {
    marginTop: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  heroPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  heroPillText: { fontSize: 12, lineHeight: 16, fontWeight: "800", color: colors.ink },
  heroHint: { fontSize: 12, lineHeight: 16, color: colors.ink },
  actionsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "flex-start",
    paddingVertical: spacing.xs,
  },
  actionItem: {
    flex: 1,
    alignItems: "center",
    gap: spacing.xs,
    minHeight: 76,
  },
  actionIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  actionLabel: { fontSize: 12, lineHeight: 16, color: colors.ink, fontWeight: "800" },
  actionValue: { fontSize: 12, lineHeight: 16, color: colors.muted, fontWeight: "400" },
  featureCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.ink,
    borderRadius: surfaceRadius,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.lg,
    minHeight: 88,
  },
  featureIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  featureTitle: { fontSize: 14, lineHeight: 18, fontWeight: "800", color: colors.white },
  featureSub: { marginTop: 3, fontSize: 12, lineHeight: 16, color: "#D8D8D0" },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  sectionTitle: { fontSize: 14, lineHeight: 18, fontWeight: "800", color: colors.ink },
  seeMore: { fontSize: 12, lineHeight: 16, color: colors.muted },
});
