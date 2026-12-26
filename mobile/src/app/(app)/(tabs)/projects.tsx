import { useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import ProjectRow from "@/components/ProjectRow";
import { EmptyState, ErrorBanner, Screen, SearchField, SegmentedPills, Sheet, SkeletonRows } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { fetchAssignedProjectIds, fetchProjects, type ProjectSummary } from "@/lib/data";
import { useOnline } from "@/lib/network";
import { colors, spacing } from "@/lib/theme";

type Filter = "all" | "active" | "past";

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
  const [filter, setFilter] = useState<Filter>("all");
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
  const showSections: { key: Filter; title: string; rows: ProjectSummary[]; past?: boolean }[] =
    filter === "all"
      ? [
          { key: "active", title: "Active projects", rows: activeProjects },
          { key: "past", title: "Past projects", rows: pastProjects, past: true },
        ]
      : filter === "active"
        ? [{ key: "active", title: "Active projects", rows: activeProjects }]
        : [{ key: "past", title: "Past projects", rows: pastProjects, past: true }];

  const totalActive = projects.filter((p) => isActive(p.status)).length;
  const totalPast = projects.length - totalActive;

  return (
    <Screen contentStyle={{ gap: spacing.md }}>
      <View style={styles.header}>
        <Text style={styles.heading}>Projects</Text>
        <Text style={styles.subheading}>
          {loading ? "Loading projects…" : `${totalActive} active · ${totalPast} past`}
        </Text>
      </View>

      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder="Search job, event, client, venue"
      />

      <SegmentedPills
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All" },
          { value: "active", label: "Active" },
          { value: "past", label: "Past" },
        ]}
      />

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <SkeletonRows count={4} />
      ) : !online && projects.length === 0 ? (
        <Sheet>
          <EmptyState
            icon="cloud-offline-outline"
            title="You're offline"
            hint="Connect to the internet to load projects."
          />
        </Sheet>
      ) : (
        showSections.map((section) =>
          section.key === "past" && filter === "all" && section.rows.length === 0 ? null : (
            <Sheet key={section.key}>
              <View style={styles.sheetHead}>
                <Text style={styles.sheetTitle}>{section.title}</Text>
                <Text style={styles.count}>{section.rows.length}</Text>
              </View>
              {section.rows.length === 0 ? (
                <EmptyState
                  icon={section.past ? "time-outline" : "briefcase-outline"}
                  title={
                    query.trim()
                      ? "No projects match your search"
                      : section.past
                        ? "No past projects yet"
                        : "No active projects right now"
                  }
                  hint={
                    query.trim()
                      ? "Try a different job, event, client or venue."
                      : section.past
                        ? "Completed and cancelled jobs will appear here."
                        : "New jobs assigned to your team will appear here."
                  }
                  actionLabel={
                    query.trim()
                      ? "Clear search"
                      : filter === "active" && totalPast > 0
                        ? "View past projects"
                        : filter === "past" && totalActive > 0
                          ? "View active projects"
                          : "Refresh"
                  }
                  onAction={
                    query.trim()
                      ? () => setQuery("")
                      : filter === "active" && totalPast > 0
                        ? () => setFilter("past")
                        : filter === "past" && totalActive > 0
                          ? () => setFilter("active")
                          : () => void load()
                  }
                />
              ) : (
                section.rows.map((project, index) => (
                  <ProjectRow
                    key={project.id}
                    project={project}
                    assigned={assignedIds.has(project.id) && profile?.role === "TECH"}
                    past={section.past}
                    last={index === section.rows.length - 1}
                    onPress={() => router.push(`/(app)/projects/${project.id}` as never)}
                  />
                ))
              )}
            </Sheet>
          ),
        )
      )}

    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingTop: spacing.sm },
  heading: {
    fontSize: 20,
    lineHeight: 27,
    fontWeight: "700",
    color: colors.ink,
  },
  subheading: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  sheetHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  sheetTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
    color: colors.ink,
  },
  count: { fontSize: 12, lineHeight: 16, color: colors.quiet, fontWeight: "400" },
});
