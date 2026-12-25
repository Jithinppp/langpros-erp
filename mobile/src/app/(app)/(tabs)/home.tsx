import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
  ErrorBanner,
  ListGroup,
  ListRow,
  LoadingView,
  Screen,
  StatusPill,
  textStyles,
} from "@/components/ui";
import { useAuth } from "@/lib/auth";
import {
  fetchAssignedProjects,
  fetchDashboardStats,
  fetchProjects,
  type DashboardStats,
  type ProjectSummary,
} from "@/lib/data";
import { formatWhen } from "@/lib/format";
import { useOnline } from "@/lib/network";
import { isInvLike, isPmLike, isTech } from "@/lib/roles";
import { colors, radius, spacing } from "@/lib/theme";

const ACTIVE_STATUSES = ["draft", "confirmed", "prep", "on_site"];

export default function HomeScreen() {
  const { profile, user } = useAuth();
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
        isTech(profile.role) ? fetchAssignedProjects(user.id) : fetchProjects(),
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

  const gearLinks = [
    { label: "Assets", icon: "cube-outline" as const, href: "/(app)/assets" },
    { label: "Kits", icon: "albums-outline" as const, href: "/(app)/kits" },
    { label: "Numbered units", icon: "pricetags-outline" as const, href: "/(app)/units" },
    { label: "Flight cases", icon: "briefcase-outline" as const, href: "/(app)/cases" },
  ];

  return (
    <Screen contentStyle={{ gap: 14 }}>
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

      <Pressable
        onPress={() => router.push("/(app)/(tabs)/scan" as never)}
        disabled={!online}
        style={({ pressed }) => [
          styles.scanAction,
          !online && { opacity: 0.45 },
          pressed && { backgroundColor: colors.primaryHover },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Scan gear QR or barcode"
      >
        <View style={styles.scanIcon}>
          <Ionicons name="scan-outline" size={21} color={colors.onPrimary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.scanTitle}>Scan gear</Text>
          <Text style={styles.scanHint}>
            {tech || inv
              ? "Check gear in or out, or look up a code"
              : "Look up an asset, case or numbered unit"}
          </Text>
        </View>
        <Ionicons name="arrow-forward" size={19} color={colors.onPrimary} />
      </Pressable>

      {loading ? (
        <LoadingView label="Loading overview…" />
      ) : !online && !stats ? (
        <View style={styles.emptySheet}>
          <Text style={textStyles.muted}>
            Connect to the internet to load your dashboard.
          </Text>
        </View>
      ) : (
        <>
          {statCards.length > 0 && (
            <ListGroup>
              {statCards.map((card, index) => (
                <ListRow
                  key={card.label}
                  title={card.label}
                  right={
                    <Text style={styles.metricValue}>{card.value ?? "—"}</Text>
                  }
                  last={index === statCards.length - 1}
                />
              ))}
            </ListGroup>
          )}

          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Gear</Text>
            </View>
            <ListGroup>
              {gearLinks.map((link, index) => (
                <ListRow
                  key={link.href}
                  icon={link.icon}
                  title={link.label}
                  onPress={() => router.push(link.href as never)}
                  last={index === gearLinks.length - 1}
                />
              ))}
            </ListGroup>
          </View>

          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {tech ? "My projects" : "Recent projects"}
              </Text>
              <Pressable
                onPress={() => router.push("/(app)/(tabs)/projects" as never)}
                hitSlop={10}
              >
                <Text style={styles.viewAll}>View all</Text>
              </Pressable>
            </View>
            {projects.length === 0 ? (
              <View style={styles.emptySheet}>
                <Text style={textStyles.muted}>
                  {tech ? "No projects assigned to you yet." : "No projects yet."}
                </Text>
              </View>
            ) : (
              <ListGroup>
                {projects.map((project, index) => (
                  <Pressable
                    key={project.id}
                    onPress={() => router.push(`/(app)/projects/${project.id}` as never)}
                    style={({ pressed }) => [
                      styles.projectRow,
                      index < projects.length - 1 && styles.projectRowDivider,
                      pressed && { backgroundColor: colors.soft },
                    ]}
                  >
                    <View style={styles.projectTop}>
                      <Text style={styles.jobId}>{project.job_id}</Text>
                      <StatusPill status={project.status} />
                    </View>
                    <Text style={styles.projectName} numberOfLines={1}>
                      {[project.clients?.name, project.event_name]
                        .filter(Boolean)
                        .join(" · ") || "Untitled project"}
                    </Text>
                    <Text style={styles.projectMeta} numberOfLines={1}>
                      {[
                        project.venues?.name ?? project.venue,
                        formatWhen(project.load_in_date ?? project.event_start_date),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                  </Pressable>
                ))}
              </ListGroup>
            )}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  homeHeader: {
    paddingTop: spacing.xs,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 999,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 18, fontWeight: "700", color: colors.onPrimary },
  greeting: { fontSize: 12, lineHeight: 16, color: colors.muted },
  emailLine: {
    marginTop: 2,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "600",
    color: colors.ink,
  },
  scanAction: {
    minHeight: 62,
    borderRadius: radius.card,
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  scanIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(11, 27, 42, 0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  scanTitle: { fontSize: 15, lineHeight: 20, fontWeight: "700", color: colors.onPrimary },
  scanHint: { marginTop: 1, fontSize: 12, lineHeight: 16, color: "rgba(11, 27, 42, 0.72)" },
  metricValue: { fontSize: 17, lineHeight: 22, fontWeight: "600", color: colors.ink },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    marginBottom: 8,
  },
  sectionTitle: { fontSize: 13, lineHeight: 18, fontWeight: "600", color: colors.muted },
  viewAll: { fontSize: 12, lineHeight: 16, fontWeight: "600", color: colors.brand },
  emptySheet: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  projectRow: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 2,
  },
  projectRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  projectTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  jobId: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "700",
    color: colors.brand,
    fontFamily: "Courier",
  },
  projectName: {
    marginTop: 2,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "600",
    color: colors.ink,
  },
  projectMeta: { fontSize: 12, lineHeight: 16, color: colors.muted },
});
