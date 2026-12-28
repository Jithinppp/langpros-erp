import { useEffect, useState } from "react";
import { Keyboard, Platform, Pressable, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/text";
import { colors, primaryShadow, spacing } from "@/lib/theme";

type TabName = "home" | "projects" | "scan" | "assets" | "profile";

type Item = {
  name: Exclude<TabName, "scan">;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
};

const LEFT_ITEMS: Item[] = [
  { name: "home", label: "Home", icon: "home-outline", activeIcon: "home" },
  {
    name: "projects",
    label: "Projects",
    icon: "briefcase-outline",
    activeIcon: "briefcase",
  },
];

const RIGHT_ITEMS: Item[] = [
  { name: "assets", label: "Assets", icon: "cube-outline", activeIcon: "cube" },
  {
    name: "profile",
    label: "Profile",
    icon: "person-outline",
    activeIcon: "person",
  },
];

export default function BottomNav({
  active,
  onPress,
}: {
  active: string;
  onPress: (name: TabName) => void;
}) {
  const insets = useSafeAreaInsets();
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const hide = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (keyboardVisible) return null;

  const renderItem = (item: Item) => {
    const selected = active === item.name;
    const color = selected ? colors.brand : colors.muted;
    return (
      <Pressable
        key={item.name}
        onPress={() => onPress(item.name)}
        accessibilityRole="tab"
        accessibilityLabel={item.label}
        accessibilityState={{ selected }}
        style={({ pressed }) => [styles.item, pressed && { opacity: 0.65 }]}
      >
        <Ionicons
          name={selected ? item.activeIcon : item.icon}
          size={22}
          color={color}
        />
        <Text style={[styles.label, { color }]} numberOfLines={1}>
          {item.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      style={[
        styles.wrap,
        { paddingBottom: Math.max(insets.bottom, spacing.sm) },
      ]}
    >
      <View style={styles.barWrap}>
        <LinearGradient
          colors={["#F0F0F0", "#FFFFFF", "#FFFFFF"]}
          locations={[0, 0.34, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.bar}
        >
          {LEFT_ITEMS.map(renderItem)}
          <View style={styles.centerSpacer} />
          {RIGHT_ITEMS.map(renderItem)}
        </LinearGradient>

        <Pressable
          onPress={() => onPress("scan")}
          accessibilityRole="tab"
          accessibilityLabel="Scan gear"
          accessibilityState={{ selected: active === "scan" }}
          style={({ pressed }) => [
            styles.scanButton,
            pressed && { opacity: 0.85 },
          ]}
        >
          <Ionicons name="scan-outline" size={26} color={colors.white} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    backgroundColor: "transparent",
  },
  barWrap: {
    height: 64,
  },
  bar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 26,
    paddingHorizontal: 6,
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  item: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  label: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "500",
  },
  centerSpacer: {
    width: 66,
  },
  scanButton: {
    position: "absolute",
    top: -10,
    left: "50%",
    marginLeft: -27,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    ...primaryShadow,
  },
});
