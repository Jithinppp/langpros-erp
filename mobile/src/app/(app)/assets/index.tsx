import { useCallback, useEffect, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Card,
  ErrorBanner,
  Field,
  LoadingView,
  PageHeader,
  Screen,
  StatusPill,
  textStyles,
} from "@/components/ui";
import { fetchAssets, type AssetListRow } from "@/lib/data";
import { colors, spacing } from "@/lib/theme";

export default function AssetsScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<AssetListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (search: string) => {
    setError(null);
    try {
      setRows(await fetchAssets(search));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load assets.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load(query);
  }, [load, query]);

  return (
    <Screen scroll={false}>
      <View style={styles.top}>
        <PageHeader
          title="Assets"
          subtitle={`${rows.length} ${rows.length === 1 ? "asset" : "assets"} · read-only list`}
          back
        />
        <Field
          value={query}
          onChangeText={setQuery}
          placeholder="Search tag, name or serial"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {error && <ErrorBanner message={error} />}
      </View>
      {loading ? (
        <LoadingView label="Loading assets…" />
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
                void load(query);
              }}
              tintColor={colors.brand}
            />
          }
          ListEmptyComponent={
            <Card>
              <Text style={textStyles.muted}>
                {query.trim() ? "No assets match that search." : "No assets yet."}
              </Text>
            </Card>
          }
          renderItem={({ item }) => (
            <Card onPress={() => router.push(`/(app)/assets/${item.id}` as never)}>
              <View style={styles.rowTop}>
                <Text style={styles.tag}>{item.asset_tag ?? "No tag"}</Text>
                <StatusPill status={item.status} />
              </View>
              <Text style={styles.name}>
                {item.name ?? item.models?.name ?? "Unnamed asset"}
              </Text>
              <Text style={textStyles.muted}>
                {[
                  [item.models?.make, item.models?.name].filter(Boolean).join(" "),
                  item.locations?.name,
                  item.kind,
                ]
                  .filter(Boolean)
                  .join(" · ")}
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
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  tag: { fontSize: 12, fontWeight: "700", color: colors.brand },
  name: {
    marginTop: spacing.sm,
    marginBottom: 4,
    fontSize: 15,
    fontWeight: "600",
    color: colors.ink,
  },
});
