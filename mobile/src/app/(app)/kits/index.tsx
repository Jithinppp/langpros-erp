import { useCallback, useEffect, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Card, ErrorBanner, LoadingView, PageHeader, Screen, textStyles } from "@/components/ui";
import { fetchKits, type KitListRow } from "@/lib/data";
import { colors, spacing } from "@/lib/theme";

export default function KitsScreen() {
  const router = useRouter();
  const [kits, setKits] = useState<KitListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setKits(await fetchKits());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load kits.");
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
          title="Kits"
          subtitle={`${kits.length} ${kits.length === 1 ? "kit" : "kits"} · reusable asset containers`}
          back
        />
        {error && <ErrorBanner message={error} />}
      </View>
      {loading ? (
        <LoadingView label="Loading kits…" />
      ) : (
        <FlatList
          data={kits}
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
              <Text style={textStyles.muted}>No kits yet.</Text>
            </Card>
          }
          renderItem={({ item }) => (
            <Card onPress={() => router.push(`/(app)/kits/${item.id}` as never)}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={textStyles.muted}>
                {item.categories?.name ?? "Kit container"}
              </Text>
              <Text style={styles.contents}>
                {item.contents.length} {item.contents.length === 1 ? "asset" : "assets"}
                {item.contents.length > 0
                  ? ` · ${item.contents.slice(0, 3).join(", ")}${item.contents.length > 3 ? ` +${item.contents.length - 3}` : ""}`
                  : ""}
              </Text>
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
  name: { fontSize: 16, fontWeight: "600", color: colors.ink },
  contents: { marginTop: spacing.sm, fontSize: 12, lineHeight: 17, color: colors.muted },
});
