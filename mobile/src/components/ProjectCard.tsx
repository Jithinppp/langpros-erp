import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pill } from "@/components/ui";
import Text from "@/components/text";
import type { ProjectSummary } from "@/lib/data";
import { formatWhen } from "@/lib/format";
import { colors, monoFont, spacing } from "@/lib/theme";

export default function ProjectCard({
  project,
  assigned = false,
  past = false,
  onPress,
}: {
  project: ProjectSummary;
  assigned?: boolean;
  past?: boolean;
  onPress: () => void;
}) {
  const eventLabel = project.event_name ?? project.clients?.name ?? "Project";
  const client = project.clients?.name;
  const type = project.project_types?.code ?? project.project_types?.name;
  const venue = [
    project.venues?.name ?? project.venue,
    project.hall_name,
    project.address,
    project.city,
  ]
    .filter(Boolean)
    .join(", ");
  const dateRange = `${formatWhen(project.load_in_date ?? project.event_start_date)} → ${formatWhen(project.load_out_date ?? project.event_end_date)}`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${project.job_id} ${eventLabel}`}
      style={({ pressed }) => [
        styles.card,
        past && { opacity: 0.75 },
        pressed && { opacity: 0.88 },
      ]}
    >
      <View style={styles.topRow}>
        <Text style={styles.jobId} numberOfLines={1}>
          {project.job_id}
        </Text>
        {assigned && <Pill label="You're on it" tone="info" />}
        {type ? (
          <Text style={styles.type} numberOfLines={1}>
            {type}
          </Text>
        ) : null}
      </View>

      <View style={styles.titleBlock}>
        <Text style={styles.title} numberOfLines={2}>
          {eventLabel}
        </Text>
        {client && client !== eventLabel ? (
          <Text style={styles.client} numberOfLines={1}>
            {client}
          </Text>
        ) : null}
      </View>

      <View style={styles.metaBlock}>
        <View style={styles.metaRow}>
          <Ionicons name="time-outline" size={14} color={colors.muted} />
          <Text style={[styles.metaText, styles.dateText]} numberOfLines={1}>
            {dateRange}
          </Text>
        </View>
        {venue ? (
          <View style={styles.metaRow}>
            <Ionicons name="location-outline" size={14} color={colors.muted} />
            <Text style={styles.metaText} numberOfLines={1}>
              {venue}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: spacing.lg,
    gap: 10,
    shadowColor: "#000000",
    shadowOpacity: 0.04,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 0 },
    elevation: 1,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  jobId: {
    flexShrink: 1,
    fontFamily: monoFont,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: colors.brand,
  },
  type: {
    marginLeft: "auto",
    maxWidth: "40%",
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
    textAlign: "right",
  },
  titleBlock: {
    gap: 2,
  },
  title: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "500",
    letterSpacing: -0.2,
    color: colors.ink,
  },
  client: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  metaBlock: {
    gap: 6,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  metaText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
    fontVariant: ["tabular-nums"],
  },
  dateText: {
    letterSpacing: -0.25,
  },
});
