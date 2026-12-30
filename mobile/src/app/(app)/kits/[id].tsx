import { useRefreshHandler } from "@/lib/refresh";
import FeatureGate from "@/components/FeatureGate";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Text from "@/components/text";
import QRCode from "react-native-qrcode-svg";
import { KitDetailSkeleton } from "@/components/skeletons";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Card,
  EmptyState,
  ErrorBanner,
  PageHeader,
  Screen,
  StatusPill,
  TableDataRow,
  TableHeadRow,
  tableStyles,
} from "@/components/ui";
import { fetchKit, type KitDetail } from "@/lib/data";
import { useOnline } from "@/lib/network";
import { colors, monoFont, spacing } from "@/lib/theme";

function KitDetailScreenContent() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = typeof params.id === "string" ? params.id : "";
  const online = useOnline();
  const router = useRouter();
  const [kit, setKit] = useState<KitDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    if (!online) {
      setLoading(false);
      return;
    }
    try {
      setKit(await fetchKit(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this kit.");
    } finally {
      setLoading(false);
    }
  }, [id, online]);

  useEffect(() => {
    void load();
  }, [load]);
  useRefreshHandler(load);

  if (loading) {
    return (
      <Screen>
        <KitDetailSkeleton
          onBack={() =>
            router.canGoBack()
              ? router.back()
              : router.replace("/(app)/kits" as never)
          }
        />
      </Screen>
    );
  }
  if (!kit) {
    return (
      <Screen>
        <PageHeader title="Kit" back />
        {error && <ErrorBanner message={error} />}
        {!online ? (
          <EmptyState
            icon="cloud-offline-outline"
            title="You're offline"
            hint="Connect to the internet to load this kit."
          />
        ) : (
          <EmptyState
            icon="albums-outline"
            title="Kit not found"
            hint="It may have been removed."
            actionLabel="Back to kits"
            onAction={() => router.replace("/(app)/kits" as never)}
          />
        )}
      </Screen>
    );
  }

  return (
    <Screen>
      <PageHeader
        title={kit.name}
        subtitle={kit.categories?.name ?? "Kit container"}
        back
      />
      {error && <ErrorBanner message={error} />}
      <Card style={styles.identityCard}>
        <View style={styles.qrBox}>
          <QRCode
            value={kit.code}
            size={122}
            color={colors.ink}
            backgroundColor={colors.white}
            quietZone={6}
          />
        </View>
        <View style={styles.identityText}>
          <Text style={styles.eyebrow}>Kit code</Text>
          <Text style={styles.kitCode} selectable>
            {kit.code}
          </Text>
          <Text style={styles.identityName} numberOfLines={2}>
            {kit.name}
          </Text>
        </View>
      </Card>
      {kit.items.length === 0 ? (
        <Card>
          <Text style={tableStyles.tdMuted}>This kit is empty.</Text>
        </Card>
      ) : (
        <View style={styles.tableCard}>
          <TableHeadRow style={styles.tableRow}>
            <Text style={[tableStyles.th, styles.assetCol]}>Asset</Text>
            <Text style={[tableStyles.th, styles.statusHeader]}>Status</Text>
          </TableHeadRow>
          {kit.items.map((item) => {
            const title =
              item.name || item.asset_tag || item.model || "Asset";
            const subtitle = [
              item.asset_tag && item.asset_tag !== title
                ? item.asset_tag
                : null,
              item.model && item.model !== title ? item.model : null,
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <TableDataRow
                key={item.id}
                onPress={() =>
                  router.push(`/(app)/assets/${item.id}` as never)
                }
                style={styles.tableRow}
              >
                <View style={styles.assetCol}>
                  <Text style={styles.assetName}>{title}</Text>
                  {subtitle ? (
                    <Text style={styles.assetMeta}>{subtitle}</Text>
                  ) : null}
                </View>
                <View style={styles.statusCol}>
                  <StatusPill status={item.status} />
                </View>
              </TableDataRow>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  identityCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
  },
  qrBox: {
    padding: spacing.xs,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  identityText: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  eyebrow: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "500",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  kitCode: {
    fontFamily: monoFont,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: "500",
    color: colors.brand,
  },
  identityName: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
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
  assetCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: spacing.sm,
  },
  statusHeader: {
    width: 100,
  },
  statusCol: {
    width: 100,
  },
  assetName: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
  },
  assetMeta: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
});


export default function KitDetailScreen() {
  return (
    <FeatureGate feature="kits">
      <KitDetailScreenContent />
    </FeatureGate>
  );
}
