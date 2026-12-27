import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, View } from "react-native";
import { Tabs } from "expo-router";
import { colors } from "@/lib/theme";

function tabIcon(name: keyof typeof Ionicons.glyphMap) {
  return function TabIcon({ focused }: { focused: boolean }) {
    return (
      <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
        <Ionicons
          name={name}
          size={21}
          color={focused ? colors.ink : colors.muted}
        />
      </View>
    );
  };
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopWidth: 1.5,
          borderTopColor: colors.border,
          elevation: 0,
          shadowOpacity: 0,
          height: 72,
          paddingTop: 8,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 12, fontWeight: "800", marginTop: 2 },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{ title: "Home", tabBarIcon: tabIcon("grid-outline") }}
      />
      <Tabs.Screen
        name="projects"
        options={{ title: "Projects", tabBarIcon: tabIcon("briefcase-outline") }}
      />
      <Tabs.Screen
        name="scan"
        options={{ title: "Scan", tabBarIcon: tabIcon("scan-outline") }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: "Profile", tabBarIcon: tabIcon("person-circle-outline") }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: 42,
    height: 28,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapActive: {
    backgroundColor: colors.primary,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
});
