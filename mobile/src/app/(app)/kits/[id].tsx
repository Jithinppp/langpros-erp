import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  EmptyState,
  ErrorBanner,
  ListGroup,
  ListRow,
  LoadingView,
  PageHeader,
  Pill,
  Screen,
  textStyles,
} from "@/components/ui";
import { fetchKit, type KitDetail } from "@/lib/data";
import { useOnline } from "@/lib/network";
import { colors } from "@/lib/theme";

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
        <PageHeader title="Kit" back />
        <LoadingView label="Loading kit…" />
      </Screen>
    );
  }
  if (!kit) {
    return (
      <Screen>
        <PageHeader title="Kit" back />
        {error && <ErrorBanner message={error} />}
        {!online ? (
          <EmptyState title="You're offline" hint="Connect to the internet to load this kit." />
        ) : (
          <EmptyState title="Kit not found" />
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
      <View>
        <Text style={styles.sectionTitle}>Assets in this kit</Text>
        {kit.items.length === 0 ? (
          <View style={styles.emptySheet}>
            <Text style={textStyles.muted}>This kit is empty.</Text>
          </View>
        ) : (
          <ListGroup>
            {kit.items.map((item, index) => (
              <ListRow
                key={item.id}
                title={item.label}
                right={
                  <Pill
                    label={item.status.replace(/_/g, " ")}
                    tone={item.status === "available" ? "positive" : "warning"}
                  />
                }
                onPress={() => router.push(`/(app)/assets/${item.id}` as never)}
                last={index === kit.items.length - 1}
              />
            ))}
          </ListGroup>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
    color: colors.muted,
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  emptySheet: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
});
