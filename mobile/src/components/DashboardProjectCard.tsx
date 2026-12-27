import { Pressable, StyleSheet, View } from "react-native";
import { StatusPill } from "@/components/ui";
import Text from "@/components/text";
import type { ProjectSummary } from "@/lib/data";
import { formatWhen } from "@/lib/format";
import { colors, monoFont, spacing } from "@/lib/theme";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function dateParts(value: string | null | undefined): { day: string; label: string } {
  if (!value) return { day: "—", label: "Date TBD" };
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return { day: "—", label: "Date TBD" };
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);
  if (Number.isNaN(date.getTime())) return { day: "—", label: "Date TBD" };
  return {
    day: String(day),
    label: `${MONTHS[month]}, ${WEEKDAYS[date.getDay()]}`,
  };
}

export default function DashboardProjectCard({
  project,
  onPress,
}: {
  project: ProjectSummary;
  onPress: () => void;
}) {
  const { day, label } = dateParts(
    project.load_in_date ??
      project.event_start_date ??
      project.load_out_date ??
      project.event_end_date,
  );
  const eventLabel =
    project.event_name ?? project.clients?.name ?? "Project";
  const chips = [
    project.clients?.name,
    project.venues?.name ?? project.venue,
  ].filter((value): value is string => Boolean(value) && value !== eventLabel);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${project.job_id} ${eventLabel}`}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.dateCol}>
        <Text style={styles.day}>{day}</Text>
        <Text style={styles.dayLabel} numberOfLines={1}>
          {label}
        </Text>
      </View>

      <View style={styles.body}>
        <View style={styles.topRow}>
          <Text style={styles.jobId} numberOfLines={1}>
            {project.job_id}
          </Text>
          <StatusPill status={project.status} />
        </View>
        <Text style={styles.title} numberOfLines={1}>
          {eventLabel}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {formatWhen(project.load_in_date ?? project.event_start_date)} →{" "}
          {formatWhen(project.load_out_date ?? project.event_end_date)}
        </Text>
        {chips.length > 0 && (
          <View style={styles.chipsRow}>
            {chips.slice(0, 2).map((chip) => (
              <View key={chip} style={styles.chip}>
                <Text style={styles.chipText} numberOfLines={1}>
                  {chip}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "stretch",
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: spacing.lg,
    shadowColor: "#000000",
    shadowOpacity: 0.04,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
    elevation: 1,
  },
  dateCol: {
    width: 62,
    justifyContent: "center",
  },
  day: {
    fontSize: 30,
    lineHeight: 34,
    fontWeight: "300",
    color: colors.ink,
  },
  dayLabel: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  body: {
    flex: 1,
    minWidth: 0,
    borderLeftWidth: 1,
    borderLeftColor: colors.softHover,
    paddingLeft: spacing.md,
    gap: 4,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
  title: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  meta: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
    fontVariant: ["tabular-nums"],
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4,
  },
  chip: {
    maxWidth: "100%",
    backgroundColor: colors.soft,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  chipText: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
});
