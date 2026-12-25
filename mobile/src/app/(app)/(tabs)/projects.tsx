import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Card, ErrorBanner, Field, LoadingView, PageHeader, Screen, StatusPill, textStyles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { fetchAssignedProjectIds, fetchProjects, type ProjectSummary } from "@/lib/data";
import { formatWhen } from "@/lib/format";
import { colors, spacing } from "@/lib/theme";

export default function ProjectsScreen() {
  const { profile, user } = useAuth();
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [assignedIds, setAssignedIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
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
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((project) =>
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

  return (
    <Screen scroll={false}>
      <View style={styles.top}>
        <PageHeader
          title="Projects"
          subtitle={`${filtered.length} ${filtered.length === 1 ? "project" : "projects"}`}
        />
        <Field
          value={query}
          onChangeText={setQuery}
          placeholder="Search job, event, client, venue"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {error && <ErrorBanner message={error} />}
      </View>
      {loading ? (
        <LoadingView label="Loading projects…" />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load();
              }}
              tintColor={colors.brand}
            />
          }
          ListEmptyComponent={
            <Card>
              <Text style={textStyles.muted}>
                {query.trim() ? "No projects match that search." : "No projects yet."}
              </Text>
            </Card>
          }
          renderItem={({ item }) => {
            const assigned = assignedIds.has(item.id) && profile?.role === "TECH";
            return (
              <Card onPress={() => router.push(`/(app)/projects/${item.id}` as never)}>
                <View style={styles.rowTop}>
                  <Text style={styles.jobId}>{item.job_id}</Text>
                  <View style={styles.pills}>
                    {assigned && (
                      <View style={[styles.assignedPill]}>
                        <Text style={styles.assignedText}>you&apos;re on it</Text>
                      </View>
                    )}
                    <StatusPill status={item.status} />
                  </View>
                </View>
                <Text style={styles.title}>
                  {item.event_name ?? item.clients?.name ?? "Untitled project"}
                </Text>
                <Text style={textStyles.muted}>
                  {[
                    item.clients?.name,
                    item.project_types?.name,
                    item.venues?.name ?? item.venue,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "No client or venue"}
                </Text>
                <Text style={styles.dates}>
                  Load {formatWhen(item.load_in_date ?? item.event_start_date)} →{" "}
                  {formatWhen(item.load_out_date ?? item.event_end_date)}
                </Text>
              </Card>
            );
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  jobId: { fontSize: 12, fontWeight: "600", color: colors.brand },
  pills: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  assignedPill: {
    backgroundColor: colors.infoSoft,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  assignedText: { fontSize: 11, fontWeight: "600", color: colors.info },
  title: {
    marginTop: spacing.sm,
    marginBottom: 4,
    fontSize: 16,
    fontWeight: "600",
    color: colors.ink,
  },
  dates: { marginTop: spacing.sm, fontSize: 12, color: colors.muted },
});
