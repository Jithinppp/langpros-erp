import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Text from "@/components/text";
import { useRouter } from "expo-router";
import {
  Card,
  EmptyState,
  ErrorBanner,
  GhostButton,
  SkeletonRows,
  PageHeader,
  SearchField,
  Screen,
  SegmentedPills,
  Sheet,
  StatusPill,
  TableDataRow,
  TableHeadRow,
  tableStyles,
  textStyles,
} from "@/components/ui";
import { fetchAssets, type AssetListRow } from "@/lib/data";
import { useOnline } from "@/lib/network";
import { colors, monoFont, spacing } from "@/lib/theme";

const KINDS = [
  { value: "", label: "All" },
  { value: "serialized", label: "Serialized" },
  { value: "bulk", label: "Bulk" },
];

export default function AssetsScreen() {
  const router = useRouter();
  const online = useOnline();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AssetListRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!online) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const result = await fetchAssets(query, kind, page);
      setRows(result.rows);
      setTotal(result.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load assets.");
    } finally {
      setLoading(false);
    }
  }, [query, kind, page, online]);

  useEffect(() => {
    void load();
  }, [load]);

  const pages = Math.max(1, Math.ceil(total / 50));

  return (
    <Screen>
      <PageHeader
        title="Assets"
        subtitle={`${total.toLocaleString()} ${total === 1 ? "item" : "items"}${query ? ` matching “${query}”` : ""} · read-only`}
      />

      <View style={styles.toolbar}>
        <SearchField
          value={query}
          onChangeText={(value) => {
            setQuery(value);
            setPage(1);
            setLoading(true);
          }}
          placeholder="Search tag, name, serial"
        />
        <SegmentedPills
          value={kind}
          onChange={(value) => {
            setKind(value);
            setPage(1);
            setLoading(true);
          }}
          options={KINDS}
        />
      </View>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <SkeletonRows count={6} />
      ) : !online && rows.length === 0 ? (
        <Card>
          <EmptyState
            icon="cloud-offline-outline"
            title="You're offline"
            hint="Connect to the internet to load assets."
          />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon="cube-outline"
            title="No assets found"
            hint={
              query.trim() || kind
                ? "Try a different search or clear the filters."
                : "Assets added in inventory will appear here."
            }
            actionLabel={query.trim() || kind ? "Clear filters" : "Refresh"}
            onAction={
              query.trim() || kind
                ? () => {
                    setQuery("");
                    setKind("");
                    setPage(1);
                    setLoading(true);
                  }
                : () => {
                    setLoading(true);
                    void load();
                  }
            }
          />
        </Card>
      ) : (
        <>
          <Sheet>
            <TableHeadRow>
              <Text style={[tableStyles.th, styles.colAsset]}>Asset</Text>
              <Text style={[tableStyles.th, styles.colLocation]}>Location</Text>
              <Text style={[tableStyles.th, styles.colStatus]}>Status</Text>
            </TableHeadRow>
            {rows.map((item) => {
              const modelName = [item.models?.make, item.models?.name]
                .filter(Boolean)
                .join(" ");
              const title =
                item.name || modelName || item.asset_tag || "Unnamed asset";
              const tag =
                item.asset_tag && item.asset_tag !== title
                  ? item.asset_tag
                  : null;
              return (
                <TableDataRow
                  key={item.id}
                  onPress={() => router.push(`/(app)/assets/${item.id}` as never)}
                >
                  <View style={styles.colAsset}>
                    <Text style={styles.assetName} numberOfLines={1}>
                      {title}
                    </Text>
                    {tag ? (
                      <Text style={styles.assetTag} numberOfLines={1}>
                        {tag}
                      </Text>
                    ) : null}
                  </View>
                  <Text
                    style={[styles.colLocation, styles.locationText]}
                    numberOfLines={2}
                  >
                    {item.locations?.name ?? "—"}
                  </Text>
                  <View style={styles.colStatus}>
                    <StatusPill status={item.status} />
                  </View>
                </TableDataRow>
              );
            })}
          </Sheet>

          {pages > 1 && (
            <View style={styles.pager}>
              <GhostButton
                label="Previous"
                disabled={page <= 1}
                onPress={() => {
                  const next = Math.max(1, page - 1);
                  setPage(next);
                  setLoading(true);
                }}
              />
              <Text style={textStyles.small}>
                Page {page} of {pages}
              </Text>
              <GhostButton
                label="Next"
                disabled={page >= pages}
                onPress={() => {
                  const next = Math.min(pages, page + 1);
                  setPage(next);
                  setLoading(true);
                }}
              />
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  toolbar: { gap: spacing.md },
  colAsset: {
    flex: 1.4,
    minWidth: 0,
  },
  colLocation: {
    flex: 0.8,
    minWidth: 0,
  },
  colStatus: {
    width: 84,
  },
  locationText: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  assetName: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  assetTag: {
    marginTop: 2,
    fontFamily: monoFont,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "500",
    color: colors.brand,
  },
  pager: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
});
