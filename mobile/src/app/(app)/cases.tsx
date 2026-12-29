import { useRefreshHandler } from "@/lib/refresh";
import FeatureGate from "@/components/FeatureGate";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Text from "@/components/text";
import { CasesTableSkeleton } from "@/components/skeletons";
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
import { fetchCases, type CaseRow } from "@/lib/data";
import { useOnline } from "@/lib/network";
import { colors, monoFont, spacing } from "@/lib/theme";

function CasesScreenContent() {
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
  useRefreshHandler(load);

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
        <View style={styles.tableCard}>
          <TableHeadRow style={styles.tableRow}>
            <Text style={[tableStyles.th, styles.caseCol]}>Case</Text>
            <Text style={[tableStyles.th, styles.pillHeader]}>Units</Text>
          </TableHeadRow>
          {rows.map((item) => (
            <TableDataRow key={item.id} style={styles.tableRow}>
              <View style={styles.caseCol}>
                <Text style={styles.caseCode}>{item.code}</Text>
                <Text style={styles.caseName}>{item.name}</Text>
              </View>
              <View style={styles.pillCol}>
                <Pill label={String(item.units)} tone="muted" />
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
  caseCol: {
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
  caseCode: {
    fontFamily: monoFont,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    color: colors.brand,
  },
  caseName: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
});


export default function CasesScreen() {
  return (
    <FeatureGate feature="cases">
      <CasesScreenContent />
    </FeatureGate>
  );
}
