import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  Card,
  EmptyState,
  ErrorBanner,
  GhostButton,
  InfoRow,
  LoadingView,
  PageHeader,
  Pill,
  PrimaryButton,
  Screen,
  Sheet,
  StatusPill,
  textStyles,
} from "@/components/ui";
import { useAuth } from "@/lib/auth";
import {
  fetchAssignedProjectIds,
  fetchProject,
  fetchProjectGear,
  type ProjectDetail,
  type ProjectGearItem,
} from "@/lib/data";
import { formatWhen } from "@/lib/format";
import { isInvLike, isTech, roleLabel } from "@/lib/roles";
import { useOnline } from "@/lib/network";
import { colors, spacing } from "@/lib/theme";

const FROZEN = ["completed", "cancelled"];

function gearLabel(item: ProjectGearItem): string {
  if (item.assets) {
    return (
      [item.assets.asset_tag, item.assets.name].filter(Boolean).join(" · ") ||
      "Asset"
    );
  }
  if (item.unit_cases) {
    return `${item.unit_cases.code} · ${item.unit_cases.name}`;
  }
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
          <EmptyState
            icon="cloud-offline-outline"
            title="You're offline"
            hint="Connect to the internet to load this project."
          />
        ) : (
          <EmptyState
            icon="briefcase-outline"
            title="Project not found"
            hint="It may have been deleted."
            actionLabel="Back to projects"
            onAction={() => router.replace("/(app)/(tabs)/projects" as never)}
          />
        )}
      </Screen>
    );
  }

  const outCount = items.filter(
    (item) => item.asset_id && outAssetIds.has(item.asset_id),
  ).length;

  return (
    <Screen>
      <PageHeader
        title={project.event_name ?? project.clients?.name ?? "Project"}
        subtitle={[project.job_id, project.clients?.name].filter(Boolean).join(" · ")}
        back
        right={<StatusPill status={project.status} />}
      />

      {error && <ErrorBanner message={error} />}

      {assigned && role === "TECH" && (
        <Pill label="You're on this project" tone="info" />
      )}

      <Card>
        <Text style={styles.sectionTitle}>Project details</Text>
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

      <Card style={styles.scanCard}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.sectionTitle}>Gear scanning</Text>
          <Text style={textStyles.muted}>
            {frozen
              ? "This project is completed or cancelled — scanning is closed."
              : canProjectScan
                ? "Open checkouts check in; planned gear checks out."
                : `Signed in as ${roleLabel(role)}. Use the Scan tab for gear lookup.`}
          </Text>
        </View>
        {canProjectScan && (
          <PrimaryButton
            label="Scan this project"
            icon="scan-outline"
            onPress={() =>
              router.push(
                `/(app)/(tabs)/scan?projectId=${project.id}` as never,
              )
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
          <Text style={textStyles.small}>
            {items.length} {items.length === 1 ? "line" : "lines"}
            {outCount > 0 ? ` · ${outCount} out` : ""}
          </Text>
        </View>
        {items.length === 0 ? (
          <Card>
            <EmptyState
              icon="cube-outline"
              title="No gear planned yet"
              hint="Gear added to this project will appear here."
            />
          </Card>
        ) : (
          <Sheet>
            {items.map((item, index) => {
              const out = Boolean(item.asset_id && outAssetIds.has(item.asset_id));
              const back = Boolean(
                item.asset_id && backAssetIds.has(item.asset_id) && !out,
              );
              const sub = [
                item.models ? [item.models.make, item.models.name].filter(Boolean).join(" ") : null,
                item.suppliers?.name ? `subrent · ${item.suppliers.name}` : null,
                item.quantity > 1 ? `qty ${item.quantity}` : null,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <View
                  key={item.id}
                  style={[
                    styles.gearRow,
                    index === items.length - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <View style={styles.gearTop}>
                    <Text style={styles.gearLabel}>{gearLabel(item)}</Text>
                    {out ? (
                      <Pill label="Out" tone="info" />
                    ) : back ? (
                      <Pill label="Back" tone="positive" />
                    ) : (
                      <Pill label="Planned" tone="muted" />
                    )}
                  </View>
                  {sub ? <Text style={textStyles.muted}>{sub}</Text> : null}
                  {item.subrent ? (
                    <Pill label="Subrent" tone="warning" />
                  ) : null}
                </View>
              );
            })}
          </Sheet>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 14, fontWeight: "800", color: colors.ink },
  scanCard: { gap: spacing.md },
  gearHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  gearRow: {
    gap: 4,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.soft,
  },
  gearTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  gearLabel: { flex: 1, fontSize: 14, fontWeight: "800", color: colors.ink },
});
