import { useCallback, useEffect, useState } from "react";
import {  } from "react-native";
import Text from "@/components/text";
import { KitsTableSkeleton } from "@/components/skeletons";
import { useRouter } from "expo-router";
import {
  Card,
  EmptyState,
  ErrorBanner,
  PageHeader,
  Screen,
  TableDataRow,
  TableHeadRow,
  TableShell,
  tableStyles,
} from "@/components/ui";
import { fetchKits, type KitListRow } from "@/lib/data";
import { useOnline } from "@/lib/network";

export default function KitsScreen() {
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
        <TableShell minWidth={700}>
          <TableHeadRow>
            <Text style={[tableStyles.th, { width: 170 }]}>Kit</Text>
            <Text style={[tableStyles.th, { width: 130 }]}>Category</Text>
            <Text style={[tableStyles.th, { width: 320 }]}>Assets</Text>
            <Text style={[tableStyles.th, { width: 60 }]}>Count</Text>
          </TableHeadRow>
          {kits.map((kit) => {
            const shown = kit.contents.slice(0, 3);
            const extra = kit.contents.length - shown.length;
            return (
              <TableDataRow
                key={kit.id}
                onPress={() => router.push(`/(app)/kits/${kit.id}` as never)}
              >
                <Text
                  style={[tableStyles.td, { width: 170, fontWeight: "500" }]}
                  numberOfLines={1}
                >
                  {kit.name}
                </Text>
                <Text style={[tableStyles.tdMuted, { width: 130 }]} numberOfLines={1}>
                  {kit.categories?.name ?? "—"}
                </Text>
                <Text style={[tableStyles.tdMuted, { width: 320 }]} numberOfLines={2}>
                  {kit.contents.length === 0
                    ? "—"
                    : `${shown.join(", ")}${extra > 0 ? ` +${extra}` : ""}`}
                </Text>
                <Text style={[tableStyles.td, { width: 60 }]}>
                  {kit.contents.length}
                </Text>
              </TableDataRow>
            );
          })}
        </TableShell>
      )}
    </Screen>
  );
}

