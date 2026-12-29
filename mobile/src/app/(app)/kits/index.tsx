import { useRefreshHandler } from "@/lib/refresh";
import FeatureGate from "@/components/FeatureGate";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Text from "@/components/text";
import { KitsTableSkeleton } from "@/components/skeletons";
import { useRouter } from "expo-router";
import {
  Card,
  EmptyState,
  ErrorBanner,
  PageHeader,
  Pill,
  Screen,
  TableDataRow,
  TableHeadRow,
  tableStyles,
} from "@/components/ui";
import { fetchKits, type KitListRow } from "@/lib/data";
import { useOnline } from "@/lib/network";
import { colors, spacing } from "@/lib/theme";

function tagsText(tags: string[]): string {
  const shown = tags.slice(0, 3);
  const more = tags.length - shown.length;
  return `${shown.join(", ")}${more > 0 ? ` +${more}` : ""}`;
}

function KitsScreenContent() {
  const router = useRouter();
  const online = useOnline();
  const [kits, setKits] = useState<KitListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!online) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      setKits(await fetchKits());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load kits.");
    } finally {
      setLoading(false);
    }
  }, [online]);

  useEffect(() => {
    void load();
  }, [load]);
  useRefreshHandler(load);

  return (
    <Screen>
      <PageHeader
        title="Kits"
        subtitle={`${kits.length} ${kits.length === 1 ? "kit" : "kits"} · reusable containers of serialized assets`}
        back
      />
      {error && <ErrorBanner message={error} />}

      {loading ? (
        <KitsTableSkeleton count={6} />
      ) : !online && kits.length === 0 ? (
        <Card>
          <EmptyState
            icon="cloud-offline-outline"
            title="You're offline"
            hint="Connect to the internet to load kits."
          />
        </Card>
      ) : kits.length === 0 ? (
        <Card>
          <EmptyState
            icon="albums-outline"
            title="No kits yet"
            hint="Kits created in inventory will appear here."
            actionLabel="Refresh"
            onAction={() => {
              setLoading(true);
              void load();
            }}
          />
        </Card>
      ) : (
        <View style={styles.tableCard}>
          <TableHeadRow style={styles.tableRow}>
            <Text style={[tableStyles.th, styles.kitCol]}>Kit</Text>
            <Text style={[tableStyles.th, styles.pillHeader]}>Assets</Text>
          </TableHeadRow>
          {kits.map((kit) => (
            <TableDataRow
              key={kit.id}
              onPress={() => router.push(`/(app)/kits/${kit.id}` as never)}
              style={styles.tableRow}
            >
              <View style={styles.kitCol}>
                <Text style={styles.kitName}>{kit.name}</Text>
                <Text style={styles.kitCode}>{kit.code}</Text>
                {kit.categories?.name ? (
                  <Text style={styles.kitCategory}>{kit.categories.name}</Text>
                ) : null}
                {kit.tags.length > 0 ? (
                  <Text style={styles.kitTags} numberOfLines={1}>
                    {tagsText(kit.tags)}
                  </Text>
                ) : null}
              </View>
              <View style={styles.pillCol}>
                <Pill label={String(kit.tags.length)} tone="muted" />
              </View>
            </TableDataRow>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tableCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  tableRow: {
    paddingHorizontal: spacing.sm,
  },
  kitCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: spacing.sm,
  },
  pillHeader: {
    width: 64,
  },
  pillCol: {
    width: 64,
  },
  kitName: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  kitCode: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: colors.brand,
  },
  kitCategory: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  kitTags: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
});


export default function KitsScreen() {
  return (
    <FeatureGate feature="kits">
      <KitsScreenContent />
    </FeatureGate>
  );
}
