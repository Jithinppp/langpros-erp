import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ErrorBanner, LoadingView, Pill, Screen, SearchField, StatusPill, textStyles } from "@/components/ui";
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
            past && { opacity: 0.72 },
            pressed && { backgroundColor: colors.soft },
          ]}
        >
          <View style={styles.rowTop}>
            <Text style={[styles.jobId, past && { color: colors.muted }]}>
              {project.job_id}
            </Text>
            {assigned && <Pill label="You're on it" tone="info" />}
          </View>
          <Text
            style={[styles.projectTitle, past && { color: colors.muted }]}
            numberOfLines={2}
          >
            {[project.clients?.name, project.event_name].filter(Boolean).join(" · ") || "—"}
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.dates} numberOfLines={1}>
              {formatWhen(project.load_in_date ?? project.event_start_date)} →{" "}
              {formatWhen(project.load_out_date ?? project.event_end_date)}
            </Text>
            <StatusPill status={project.status} />
          </View>
        </Pressable>
      );
    });

  const totalActive = projects.filter((p) => isActive(p.status)).length;
  const totalPast = projects.length - totalActive;

  return (
    <Screen contentStyle={{ gap: spacing.md }}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heading}>Projects</Text>
          <Text style={styles.subheading}>
            {loading
              ? "Loading projects…"
              : `${totalActive} active · ${totalPast} past`}
          </Text>
        </View>
      </View>

      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder="Search job, event, client, venue"
      />

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingView label="Loading projects…" />
      ) : !online && projects.length === 0 ? (
        <View style={styles.sheet}>
          <Text style={styles.emptyText}>
            Connect to the internet to load projects.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.sheet}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Active projects</Text>
              <Text style={styles.count}>{activeProjects.length}</Text>
            </View>
            {activeProjects.length === 0 ? (
              <Text style={styles.emptyText}>
                {query.trim() ? "No active projects match your search." : "No active projects right now."}
              </Text>
            ) : (
              renderRows(activeProjects)
            )}
          </View>

          {pastProjects.length > 0 && (
            <View style={styles.sheet}>
              <View style={styles.sheetHead}>
                <Text style={styles.sheetTitle}>Past projects</Text>
                <Text style={styles.count}>{pastProjects.length}</Text>
              </View>
              {renderRows(pastProjects, true)}
            </View>
          )}

          {query.trim() && filtered.length === 0 && (
            <Text style={[textStyles.small, { textAlign: "center" }]}>
              Try a different search.
            </Text>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: spacing.sm,
  },
  heading: {
    fontSize: 24,
    lineHeight: 29,
    fontWeight: "700",
    color: colors.ink,
  },
  subheading: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  sheet: {
    backgroundColor: colors.card,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  sheetHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  sheetTitle: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "600",
    color: colors.ink,
  },
  count: { fontSize: 12, lineHeight: 16, color: colors.quiet, fontWeight: "500" },
  row: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.soft,
    gap: 3,
  },
  rowTop: {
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
  projectTitle: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "500",
    color: colors.ink,
  },
  metaRow: {
    marginTop: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  dates: {
    flex: 1,
    fontSize: 11,
    lineHeight: 15,
    color: colors.muted,
  },
  emptyText: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    fontSize: 13,
    color: colors.muted,
  },
});
