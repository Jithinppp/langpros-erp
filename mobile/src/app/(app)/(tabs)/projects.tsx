import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Card, ErrorBanner, Field, GhostButton, LoadingView, PageHeader, Pill, Screen, StatusPill, textStyles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { fetchAssignedProjectIds, fetchProjects, type ProjectSummary } from "@/lib/data";
import { formatWhen } from "@/lib/format";
import { useOnline } from "@/lib/network";
import { colors, spacing } from "@/lib/theme";

function isActive(status: string): boolean {
  return status !== "completed" && status !== "cancelled";
}

export default function ProjectsScreen() {
  const { profile, user } = useAuth();
  const online = useOnline();
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [assignedIds, setAssignedIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!online) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const [rows, ids] = await Promise.all([
        fetchProjects(),
        user ? fetchAssignedProjectIds(user.id) : Promise.resolve(new Set<string>()),
      ]);
      setProjects(rows);
      setAssignedIds(ids);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load projects.");
    } finally {
      setLoading(false);
    }
  }, [user, online]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const ordered = [...projects].sort((a, b) => {
      const aActive = isActive(a.status) ? 0 : 1;
      const bActive = isActive(b.status) ? 0 : 1;
      if (aActive !== bActive) return aActive - bActive;
      return (a.load_in_date ?? "").localeCompare(b.load_in_date ?? "");
    });
    if (!q) return ordered;
    return ordered.filter((project) =>
      [
        project.job_id,
        project.event_name,
        project.clients?.name,
        project.venues?.name,
        project.venue,
        project.status,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [projects, query]);

  const activeProjects = filtered.filter((project) => isActive(project.status));
  const pastProjects = filtered.filter((project) => !isActive(project.status));

  const renderRows = (rows: ProjectSummary[], past = false) =>
    rows.map((project, index) => {
      const assigned = assignedIds.has(project.id) && profile?.role === "TECH";
      return (
        <Pressable
          key={project.id}
          onPress={() => router.push(`/(app)/projects/${project.id}` as never)}
          style={({ pressed }) => [
            styles.row,
            index === rows.length - 1 && { borderBottomWidth: 0 },
            past && { opacity: 0.75 },
            pressed && { backgroundColor: colors.soft },
          ]}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={styles.titleLine}>
              <Text style={[styles.jobId, past && { color: colors.muted }]}>
                {project.job_id}
              </Text>
              <Text style={[styles.projectLine, past && { color: colors.muted }]} numberOfLines={2}>
                {[project.clients?.name, project.event_name].filter(Boolean).join(" · ") || "—"}
              </Text>
            </View>
            <View style={styles.metaLine}>
              <Text style={styles.dateText}>
                {formatWhen(project.load_in_date ?? project.event_start_date)} →{" "}
                {formatWhen(project.load_out_date ?? project.event_end_date)}
              </Text>
              <StatusPill status={project.status} />
            </View>
          </View>
          {assigned && <Pill label="you're on it" tone="info" />}
        </Pressable>
      );
    });

  return (
    <Screen>
      <PageHeader
        title="Projects"
        subtitle="Open a project to see its gear list and check gear in and out."
      />
      <Field
        value={query}
        onChangeText={setQuery}
        placeholder="Search job, event, client, venue"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingView label="Loading projects…" />
      ) : !online && projects.length === 0 ? (
        <Card>
          <Text style={textStyles.muted}>
            Connect to the internet to load projects.
          </Text>
        </Card>
      ) : (
        <>
          <Card style={styles.section}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Active projects</Text>
              <Text style={textStyles.small}>{activeProjects.length}</Text>
            </View>
            {activeProjects.length === 0 ? (
              <Text style={styles.emptyText}>No active projects right now.</Text>
            ) : (
              renderRows(activeProjects)
            )}
          </Card>

          {pastProjects.length > 0 && (
            <Card style={styles.section}>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>Past projects</Text>
                <Text style={textStyles.small}>{pastProjects.length}</Text>
              </View>
              {renderRows(pastProjects, true)}
            </Card>
          )}

          {query.trim() && filtered.length === 0 && (
            <GhostButton label="Clear search" onPress={() => setQuery("")} />
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    padding: 0,
    overflow: "hidden",
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  sectionTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.soft,
  },
  titleLine: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", gap: 6 },
  jobId: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "700",
    color: colors.brand,
    fontFamily: "Courier",
  },
  projectLine: { fontSize: 14, lineHeight: 19, color: colors.ink, fontWeight: "500" },
  metaLine: {
    marginTop: 4,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.sm,
  },
  dateText: { fontSize: 12, lineHeight: 16, color: colors.muted },
  emptyText: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    fontSize: 13,
    color: colors.muted,
  },
});
