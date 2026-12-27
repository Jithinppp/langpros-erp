import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pill } from "@/components/ui";
import Text from "@/components/text";
import type { ProjectSummary } from "@/lib/data";
import { formatWhen } from "@/lib/format";
import {
  colors,
  humanStatus,
  monoFont,
  spacing,
  statusTone,
  toneColors,
} from "@/lib/theme";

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
  const tone = statusTone(project.status);
  const pair = toneColors[tone];
  const eventLabel = project.event_name ?? project.clients?.name ?? "Project";
  const client = project.clients?.name;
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
      <View style={styles.top}>
        <View style={styles.titleBlock}>
          <View style={styles.jobRow}>
            <Text style={styles.jobId} numberOfLines={1}>
              {project.job_id}
            </Text>
            {assigned && <Pill label="You're on it" tone="info" />}
          </View>
          <Text style={styles.title} numberOfLines={2}>
            {eventLabel}
          </Text>
          {client && client !== eventLabel && (
            <Text style={styles.client} numberOfLines={1}>
              {client}
            </Text>
          )}
        </View>
        <View style={[styles.tile, { backgroundColor: pair.bg }]}>
          <Text style={[styles.tileText, { color: pair.fg }]} numberOfLines={2}>
            {humanStatus(project.status).toUpperCase()}
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.detailsRow}>
        <View style={styles.details}>
          {project.project_types?.name ? (
            <Text style={styles.detailStrong} numberOfLines={1}>
              {project.project_types.name}
            </Text>
          ) : null}
          <Text style={styles.detail} numberOfLines={1}>
            {dateRange}
          </Text>
          {venue ? (
            <Text style={styles.detailMuted} numberOfLines={2}>
              {venue}
            </Text>
          ) : null}
        </View>
        <Ionicons
          name="arrow-forward"
          size={18}
          color={colors.ink}
          style={styles.arrow}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 28,
    padding: spacing.xl,
    shadowColor: "#000000",
    shadowOpacity: 0.04,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 0 },
    elevation: 1,
  },
  top: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  jobRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: 2,
  },
  jobId: {
    flexShrink: 1,
    fontFamily: monoFont,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: colors.brand,
  },
  title: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "500",
    letterSpacing: -0.2,
    color: colors.ink,
  },
  client: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500",
    letterSpacing: -0.15,
    color: colors.ink,
  },
  tile: {
    width: 76,
    minHeight: 68,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  tileText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "500",
    letterSpacing: 0.3,
    textAlign: "center",
  },
  divider: {
    height: 1,
    backgroundColor: colors.softHover,
    marginVertical: spacing.lg,
  },
  detailsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.md,
  },
  details: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  detailStrong: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    color: colors.ink,
  },
  detail: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
    fontVariant: ["tabular-nums"],
  },
  detailMuted: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  arrow: {
    marginBottom: 2,
  },
});
