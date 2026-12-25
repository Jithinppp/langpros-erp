import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  Card,
  EmptyState,
  ErrorBanner,
  GhostButton,
  InfoRow,
  ListGroup,
  LoadingView,
  PageHeader,
  Pill,
  PrimaryButton,
  Screen,
  StatusPill,
} from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useOnline } from "@/lib/network";
import {
  fetchAssignedProjectIds,
  fetchProject,
  fetchProjectGear,
  type ProjectDetail,
  type ProjectGearItem,
} from "@/lib/data";
import { formatWhen } from "@/lib/format";
import { isInvLike, isTech, roleLabel } from "@/lib/roles";
import { colors, spacing } from "@/lib/theme";

const FROZEN = ["completed", "cancelled"];

function gearLabel(item: ProjectGearItem): string {
  if (item.assets) {
    return (
      [item.assets.asset_tag, item.assets.name].filter(Boolean).join(" · ") ||
      "Asset"
    );
  }
  if (item.unit_cases) return `${item.unit_cases.code} · ${item.unit_cases.name}`;
  if (item.kits) return `Kit ${item.kits.name}`;
  if (item.models) {
    return (
      [item.models.make, item.models.name].filter(Boolean).join(" ") ||
      "Model count"
    );
  }
  return "Gear item";
}

export default function ProjectDetailScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const projectId = typeof params.id === "string" ? params.id : "";
  const router = useRouter();
  const { profile, user } = useAuth();
  const online = useOnline();
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [items, setItems] = useState<ProjectGearItem[]>([]);
  const [outAssetIds, setOutAssetIds] = useState<Set<string>>(new Set());
  const [backAssetIds, setBackAssetIds] = useState<Set<string>>(new Set());
  const [assigned, setAssigned] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!projectId) return;
    if (!online) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const [detail, gear, assignments] = await Promise.all([
        fetchProject(projectId),
        fetchProjectGear(projectId),
        user ? fetchAssignedProjectIds(user.id) : Promise.resolve(new Set<string>()),
      ]);
      setProject(detail);
      setItems(gear.items);
      const out = new Set<string>();
      const back = new Set<string>();
      for (const row of gear.checkouts) {
        if (!row.asset_id) continue;
        if (!row.checked_in_at) out.add(row.asset_id);
        else back.add(row.asset_id);
      }
      for (const id of out) back.delete(id);
      setOutAssetIds(out);
      setBackAssetIds(back);
      setAssigned(assignments.has(projectId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this project.");
    } finally {
      setLoading(false);
    }
  }, [projectId, user, online]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const role = profile?.role ?? null;
  const frozen = project ? FROZEN.includes(project.status) : false;
  const canProjectScan =
    Boolean(project) &&
    online &&
    !frozen &&
    (isInvLike(role) || (isTech(role) && assigned));

  if (loading && !project) {
    return (
      <Screen>
        <PageHeader title="Project" back />
        <LoadingView label="Loading project…" />
      </Screen>
    );
  }

  if (!project) {
    return (
      <Screen>
        <PageHeader title="Project" back />
        {error && <ErrorBanner message={error} />}
        {!online ? (
          <EmptyState title="You're offline" hint="Connect to the internet to load this project." />
        ) : (
          <EmptyState title="Project not found" hint="It may have been deleted." />
        )}
      </Screen>
    );
  }

  const outCount = items.filter(
    (item) => item.asset_id && outAssetIds.has(item.asset_id),
  ).length;

  return (
    <Screen contentStyle={{ gap: 14 }}>
      <PageHeader
        title={project.job_id}
        subtitle={project.event_name ?? "Untitled project"}
        back
        right={<StatusPill status={project.status} />}
      />

      {error && <ErrorBanner message={error} />}

      {assigned && role === "TECH" && (
        <Pill label="You're on this project" tone="info" />
      )}

      <View>
        <Text style={styles.sectionTitle}>Details</Text>
        <Card style={{ paddingVertical: 4 }}>
          <InfoRow label="Client" value={project.clients?.name} />
          <InfoRow label="Type" value={project.project_types?.name} />
          <InfoRow
            label="Event"
            value={`${formatWhen(project.event_start_date)} → ${formatWhen(project.event_end_date)}`}
          />
          <InfoRow
            label="Load window"
            value={`${formatWhen(project.load_in_date)} → ${formatWhen(project.load_out_date)}`}
          />
          <InfoRow
            label="Venue"
            value={[project.venues?.name ?? project.venue, project.hall_name]
              .filter(Boolean)
              .join(" · ")}
          />
          <InfoRow
            label="Address"
            value={[project.address, project.city].filter(Boolean).join(", ")}
          />
          <InfoRow label="Notes" value={project.notes} />
        </Card>
      </View>

      <Card style={styles.scanCard}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.scanTitle}>Gear scanning</Text>
          <Text style={styles.scanHint}>
            {frozen
              ? "Completed or cancelled — scanning is closed."
              : canProjectScan
                ? "Open checkouts check in; planned gear checks out."
                : `Signed in as ${roleLabel(role)}. Use Scan for gear lookup.`}
          </Text>
        </View>
        {canProjectScan && (
          <PrimaryButton
            label="Scan this project"
            icon="scan-outline"
            onPress={() =>
              router.push(`/(app)/(tabs)/scan?projectId=${project.id}` as never)
            }
          />
        )}
        <GhostButton
          label="Look up a gear code"
          icon="search-outline"
          disabled={!online}
          onPress={() => router.push("/(app)/(tabs)/scan" as never)}
        />
      </Card>

      <View>
        <View style={styles.gearHeader}>
          <Text style={styles.sectionTitle}>Gear list</Text>
          <Text style={styles.gearCount}>
            {items.length} {items.length === 1 ? "line" : "lines"}
            {outCount > 0 ? ` · ${outCount} out` : ""}
          </Text>
        </View>
        {items.length === 0 ? (
          <View style={styles.emptySheet}>
            <Text style={styles.emptyText}>No gear is planned on this project yet.</Text>
          </View>
        ) : (
          <ListGroup>
            {items.map((item, index) => {
              const out = Boolean(item.asset_id && outAssetIds.has(item.asset_id));
              const back = Boolean(
                item.asset_id && backAssetIds.has(item.asset_id) && !out,
              );
              const sub = [
                item.models
                  ? [item.models.make, item.models.name].filter(Boolean).join(" ")
                  : null,
                item.suppliers?.name ? `Subrent · ${item.suppliers.name}` : null,
                item.quantity > 1 ? `Qty ${item.quantity}` : null,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <View
                  key={item.id}
                  style={[styles.gearRow, index === items.length - 1 && { borderBottomWidth: 0 }]}
                >
                  <View style={styles.gearTop}>
                    <Text style={styles.gearLabel} numberOfLines={2}>
                      {gearLabel(item)}
                    </Text>
                    {out ? (
                      <Pill label="Out" tone="info" />
                    ) : back ? (
                      <Pill label="Back" tone="positive" />
                    ) : (
                      <Pill label="Planned" tone="muted" />
                    )}
                  </View>
                  {sub ? (
                    <Text style={styles.gearSub} numberOfLines={1}>
                      {sub}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </ListGroup>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
    color: colors.muted,
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  scanCard: { gap: 10 },
  scanTitle: { fontSize: 14, lineHeight: 19, fontWeight: "600", color: colors.ink },
  scanHint: { fontSize: 12, lineHeight: 17, color: colors.muted },
  gearHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  gearCount: { fontSize: 11, lineHeight: 15, color: colors.quiet },
  gearRow: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
    gap: 2,
  },
  gearTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  gearLabel: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
    color: colors.ink,
  },
  gearSub: { fontSize: 11, lineHeight: 15, color: colors.quiet },
  emptySheet: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  emptyText: { fontSize: 13, lineHeight: 18, color: colors.muted },
});
