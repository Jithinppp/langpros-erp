import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import {
  Card,
  ErrorBanner,
  LoadingView,
  PageHeader,
  Screen,
  TableDataRow,
  TableHeadRow,
  TableShell,
  tableStyles,
  textStyles,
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
        subtitle={`${rows.length} ${rows.length === 1 ? "case" : "cases"} · a case QR checks its whole contents in and out · read-only`}
        back
      />
      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingView label="Loading flight cases…" />
      ) : !online && rows.length === 0 ? (
        <Card>
          <Text style={textStyles.muted}>
            Connect to the internet to load flight cases.
          </Text>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <Text style={textStyles.muted}>No flight cases yet.</Text>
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
