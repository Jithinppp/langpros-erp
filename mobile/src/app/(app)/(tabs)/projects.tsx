import FeatureGate from "@/components/FeatureGate";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View, type TextInputInstance } from "react-native";
import Text from "@/components/text";
import { useRouter } from "expo-router";
import AccountHeader from "@/components/AccountHeader";
import { ProjectsListSkeleton } from "@/components/skeletons";
import ProjectCard from "@/components/ProjectCard";
import {
  Card,
  EmptyState,
  ErrorBanner,
  Screen,
  SearchField,
  SegmentedPills,
} from "@/components/ui";
import { useAuth } from "@/lib/auth";
import {
  fetchAssignedProjectIds,
  fetchAssignedProjects,
  fetchProjects,
  type ProjectSummary,
} from "@/lib/data";
import { useOnline } from "@/lib/network";
import { rememberProject } from "@/lib/project-cache";
import { colors, spacing } from "@/lib/theme";

type Filter = "all" | "active" | "past";

function isActive(status: string): boolean {
  return status !== "completed" && status !== "cancelled";
}

function ProjectsScreenContent() {
  const { profile, user, isFeatureEnabled } = useAuth();
  const online = useOnline();
  const router = useRouter();
  const searchRef = useRef<TextInputInstance>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [assignedIds, setAssignedIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isTechRole = profile?.role === "TECH";

  const load = useCallback(async () => {
    if (!online) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const techOnly = profile?.role === "TECH";
      const [rows, ids] = await Promise.all([
        techOnly && user ? fetchAssignedProjects(user.id) : fetchProjects(),
        user
          ? fetchAssignedProjectIds(user.id)
          : Promise.resolve(new Set<string>()),
      ]);
      setProjects(rows);
      setAssignedIds(ids);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load projects.");
    } finally {
      setLoading(false);
    }
  }, [user, online, profile?.role]);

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
  const rows =
    filter === "active"
      ? activeProjects
      : filter === "past"
        ? pastProjects
        : filtered;
  const totalActive = projects.filter((p) => isActive(p.status)).length;
  const totalPast = projects.length - totalActive;

  const emptyTitle = query.trim()
    ? "No projects match your search"
    : filter === "past"
      ? "No past projects yet"
      : filter === "active"
        ? "No active projects right now"
        : isTechRole
          ? "No projects assigned yet"
          : "No projects yet";
  const emptyHint = query.trim()
    ? "Try a different job, event, client or venue."
    : filter === "past"
      ? "Completed and cancelled jobs will appear here."
      : filter === "active"
        ? "New jobs assigned to your team will appear here."
        : "Projects you can access will appear here.";
  const emptyActionLabel = query.trim()
    ? "Clear search"
    : filter === "active" && totalPast > 0
      ? "View past projects"
      : filter === "past" && totalActive > 0
        ? "View active projects"
        : "Refresh";
  const emptyAction = query.trim()
    ? () => setQuery("")
    : filter === "active" && totalPast > 0
      ? () => setFilter("past")
      : filter === "past" && totalActive > 0
        ? () => setFilter("active")
        : () => void load();

  const displayName =
    profile?.full_name?.trim() || user?.email?.split("@")[0] || "there";
  const initial = displayName.slice(0, 1).toUpperCase();

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <AccountHeader
        displayName={displayName}
        initial={initial}
        onSearch={() => searchRef.current?.focus()}
        onCalendar={
          isFeatureEnabled("calendar")
            ? () => router.push("/(app)/calendar" as never)
            : undefined
        }
      />
      <Text style={styles.pageTitle}>Your{"\n"}Projects</Text>

      <SearchField
        inputRef={searchRef}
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
        <ProjectsListSkeleton count={4} />
      ) : !online && projects.length === 0 ? (
        <Card>
          <EmptyState
            title="You're offline"
            hint="Connect to the internet to load projects."
          />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            title={emptyTitle}
            hint={emptyHint}
            actionLabel={emptyActionLabel}
            onAction={emptyAction}
          />
        </Card>
      ) : (
        <View style={styles.list}>
          {rows.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              assigned={
                assignedIds.has(project.id) && profile?.role === "TECH"
              }
              showType
              past={!isActive(project.status)}
              onPress={() => {
                rememberProject(
                  project,
                  assignedIds.has(project.id) && profile?.role === "TECH",
                );
                router.push(`/(app)/projects/${project.id}` as never);
              }}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pageTitle: {
    fontSize: 32,
    lineHeight: 36,
    fontWeight: "300",
    color: colors.ink,
  },
  list: {
    gap: spacing.lg,
  },
});


export default function ProjectsScreen() {
  return (
    <FeatureGate feature="projects">
      <ProjectsScreenContent />
    </FeatureGate>
  );
}
