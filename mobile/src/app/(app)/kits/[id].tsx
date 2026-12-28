import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Text from "@/components/text";
import { KitDetailSkeleton } from "@/components/skeletons";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Card,
  EmptyState,
  ErrorBanner,
  PageHeader,
  Pill,
  Screen,
  textStyles,
} from "@/components/ui";
import { fetchKit, type KitDetail } from "@/lib/data";
import { useOnline } from "@/lib/network";
import { colors, spacing } from "@/lib/theme";

export default function KitDetailScreen() {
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
      <Card>
        <Text style={styles.sectionTitle}>Assets in this kit</Text>
        {kit.items.length === 0 ? (
          <Text style={textStyles.muted}>This kit is empty.</Text>
        ) : (
          <View style={{ gap: spacing.sm }}>
            {kit.items.map((item) => (
              <View key={item.id} style={styles.itemRow}>
                <Text style={styles.itemLabel}>{item.label}</Text>
                <Pill label={item.status.replace(/_/g, " ")} tone={item.status === "available" ? "positive" : "warning"} />
                <Pressable
                  onPress={() => router.push(`/(app)/assets/${item.id}` as never)}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${item.label}`}
                  hitSlop={8}
                  style={styles.openButton}
                >
                  <Text style={styles.open}>Open</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500",
    color: colors.ink,
    marginBottom: spacing.md,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  itemLabel: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.ink },
  openButton: { minHeight: 44, justifyContent: "center", paddingLeft: spacing.sm },
  open: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.link,
  },
});
