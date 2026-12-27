import { Pressable, StyleSheet, Text, View } from "react-native";
import { Pill, StatusPill } from "@/components/ui";
import type { ProjectSummary } from "@/lib/data";
import { formatWhen } from "@/lib/format";
import { colors, monoFont, spacing } from "@/lib/theme";

export default function ProjectRow({
  project,
  assigned = false,
  past = false,
  last = false,
  onPress,
}: {
  project: ProjectSummary;
  assigned?: boolean;
  past?: boolean;
  last?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${project.job_id} ${[project.clients?.name, project.event_name].filter(Boolean).join(" ")}`}
      style={({ pressed }) => [
        styles.row,
        last && { borderBottomWidth: 0 },
        past && { opacity: 0.65 },
        pressed && { backgroundColor: colors.soft },
      ]}
    >
      <View style={styles.rowTop}>
        <Text style={[styles.jobId, past && { color: colors.muted }]} numberOfLines={1}>
          {project.job_id}
        </Text>
        {assigned && <Pill label="You're on it" tone="info" />}
      </View>
      <Text
        style={[styles.projectTitle, past && { color: colors.muted }]}
        numberOfLines={1}
      >
        {[project.clients?.name, project.event_name].filter(Boolean).join(" · ") || "—"}
      </Text>
      <View style={styles.metaRow}>
        <Text style={styles.meta} numberOfLines={1}>
          {formatWhen(project.load_in_date ?? project.event_start_date)} →{" "}
          {formatWhen(project.load_out_date ?? project.event_end_date)}
        </Text>
        <StatusPill status={project.status} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 3,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 66,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  jobId: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
    color: colors.brand,
    fontFamily: monoFont,
  },
  projectTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "600",
    color: colors.ink,
  },
  metaRow: {
    marginTop: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  meta: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
});
