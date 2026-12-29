import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { Tabs } from "expo-router";
import { StyleSheet, type ColorValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/text";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";

function TabLabel({
  label,
  color,
  focused,
}: {
  label: string;
  color: ColorValue;
  focused: boolean;
}) {
  const tint = typeof color === "string" ? color : colors.muted;
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.82}
      style={[styles.label, { color: tint, fontWeight: focused ? "500" : "400" }]}
    >
      {label}
    </Text>
  );
}

function tabIcon(
  icon: keyof typeof Ionicons.glyphMap,
  activeIcon: keyof typeof Ionicons.glyphMap,
) {
  return function TabIcon({
    focused,
    color,
  }: {
    focused: boolean;
    color: ColorValue;
  }) {
    const tint = typeof color === "string" ? color : colors.muted;
    return (
      <Ionicons name={focused ? activeIcon : icon} size={23} color={tint} />
    );
  };
}

function tabLabel(label: string) {
  return function Label({
    focused,
    color,
  }: {
    focused: boolean;
    color: ColorValue;
  }) {
    return <TabLabel label={label} color={color} focused={focused} />;
  };
}

export default function TabsLayout() {
  const { profile, isFeatureEnabled } = useAuth();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);
  const isPmOnly = profile?.role === "PM";

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.page },
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelPosition: "below-icon",
        tabBarHideOnKeyboard: true,
        tabBarItemStyle: { paddingHorizontal: 0 },
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopWidth: 0,
          elevation: 0,
          shadowOpacity: 0,
          height: 58 + bottomInset,
          paddingTop: 6,
          paddingBottom: bottomInset,
        },
        tabBarBackground: () => (
          <LinearGradient
            colors={["#F0F0F0", "#FFFFFF", "#FFFFFF"]}
            locations={[0, 0.34, 1]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ),
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarIcon: tabIcon("home-outline", "home"),
          tabBarLabel: tabLabel("Home"),
        }}
      />
      <Tabs.Screen
        name="projects"
        options={{
          title: "Projects",
          tabBarIcon: tabIcon("briefcase-outline", "briefcase"),
          tabBarLabel: tabLabel("Projects"),
          ...(isFeatureEnabled("projects") ? {} : { href: null }),
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: isPmOnly ? "Lookup" : "Scan",
          tabBarIcon: isPmOnly
            ? tabIcon("search-outline", "search")
            : tabIcon("scan-outline", "scan"),
          tabBarLabel: tabLabel(isPmOnly ? "Lookup" : "Scan"),
        }}
      />
      <Tabs.Screen
        name="assets"
        options={{
          title: "Assets",
          tabBarIcon: tabIcon("cube-outline", "cube"),
          tabBarLabel: tabLabel("Assets"),
          ...(isFeatureEnabled("assets") ? {} : { href: null }),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: tabIcon("person-outline", "person"),
          tabBarLabel: tabLabel("Profile"),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 11,
    lineHeight: 14,
    textAlign: "center",
  },
});
