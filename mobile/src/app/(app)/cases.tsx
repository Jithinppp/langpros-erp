import { useCallback, useEffect, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Card, ErrorBanner, LoadingView, PageHeader, Screen, textStyles } from "@/components/ui";
import { fetchCases, type CaseRow } from "@/lib/data";
import { colors, spacing } from "@/lib/theme";

export default function CasesScreen() {
  const [rows, setRows] = useState<CaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setRows(await fetchCases());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load flight cases.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Screen scroll={false}>
      <View style={styles.top}>
        <PageHeader
          title="Flight cases"
          subtitle={`${rows.length} ${rows.length === 1 ? "case" : "cases"} · scan a case code to move its contents`}
          back
        />
        {error && <ErrorBanner message={error} />}
      </View>
      {loading ? (
        <LoadingView label="Loading flight cases…" />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load();
              }}
              tintColor={colors.brand}
            />
          }
          ListEmptyComponent={
            <Card>
              <Text style={textStyles.muted}>No flight cases yet.</Text>
            </Card>
          }
          renderItem={({ item }) => (
            <Card>
              <View style={styles.rowTop}>
                <Text style={styles.code}>{item.code}</Text>
                <Text style={styles.units}>
                  {item.units} {item.units === 1 ? "unit" : "units"}
                </Text>
              </View>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={textStyles.muted}>{item.locations?.name ?? "No location"}</Text>
            </Card>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  code: { fontSize: 14, fontWeight: "700", color: colors.brand, fontFamily: "Courier" },
  units: { fontSize: 13, fontWeight: "600", color: colors.muted },
  name: { marginTop: spacing.sm, marginBottom: 4, fontSize: 14, fontWeight: "600", color: colors.ink },
});
