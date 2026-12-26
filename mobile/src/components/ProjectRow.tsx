import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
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
      <View style={styles.iconBubble}>
        <Ionicons
          name="briefcase-outline"
          size={17}
          color={past ? colors.muted : colors.brand}
        />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={styles.rowTop}>
          <Text style={[styles.jobId, past && { color: colors.muted }]} numberOfLines={1}>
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
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  iconBubble: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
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
    lineHeight: 15,
    fontWeight: "700",
    color: colors.brand,
    fontFamily: monoFont,
  },
  projectTitle: {
    marginTop: 2,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "700",
    color: colors.ink,
  },
  metaRow: {
    marginTop: 5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  dates: {
    flex: 1,
    fontSize: 12,
    lineHeight: 15,
    color: colors.muted,
  },
});
