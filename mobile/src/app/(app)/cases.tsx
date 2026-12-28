import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import Text from "@/components/text";
import { CasesTableSkeleton } from "@/components/skeletons";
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
import { fetchCases, type CaseRow } from "@/lib/data";
import { useOnline } from "@/lib/network";

export default function CasesScreen() {
  const online = useOnline();
  const [rows, setRows] = useState<CaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!online) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      setRows(await fetchCases());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load flight cases.");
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
        title="Flight cases"
        subtitle={`${rows.length} ${rows.length === 1 ? "case" : "cases"} · a case QR checks its whole contents in and out`}
        back
      />
      {error && <ErrorBanner message={error} />}

      {loading ? (
        <CasesTableSkeleton count={6} />
      ) : !online && rows.length === 0 ? (
        <Card>
          <EmptyState
            icon="cloud-offline-outline"
            title="You're offline"
            hint="Connect to the internet to load flight cases."
          />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon="briefcase-outline"
            title="No flight cases yet"
            hint="Cases created in inventory will appear here."
            actionLabel="Refresh"
            onAction={() => {
              setLoading(true);
              void load();
            }}
          />
        </Card>
      ) : (
        <TableShell minWidth={660}>
          <TableHeadRow>
            <Text style={[tableStyles.th, { width: 220 }]}>Case</Text>
            <Text style={[tableStyles.th, { width: 340 }]}>Units</Text>
            <Text style={[tableStyles.th, { width: 70 }]}>Count</Text>
          </TableHeadRow>
          {rows.map((item) => {
            const shown = item.unitCodes.slice(0, 4);
            const extra = item.unitCodes.length - shown.length;
            return (
              <TableDataRow key={item.id}>
                <View style={{ width: 220 }}>
                  <Text style={tableStyles.tdMono} numberOfLines={1}>
                    {item.code}
                  </Text>
                  <Text style={tableStyles.tdSub} numberOfLines={1}>
                    {item.name}
                  </Text>
                </View>
                <Text style={[tableStyles.tdMuted, { width: 340 }]} numberOfLines={2}>
                  {item.unitCodes.length === 0
                    ? "—"
                    : `${shown.join(", ")}${extra > 0 ? ` +${extra}` : ""}`}
                </Text>
                <Text style={[tableStyles.td, { width: 70 }]}>{item.units}</Text>
              </TableDataRow>
            );
          })}
        </TableShell>
      )}
    </Screen>
  );
}
