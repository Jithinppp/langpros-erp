import { Tabs } from "expo-router";
import BottomNav from "@/components/BottomNav";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={({ state, navigateToTab }) => (
        <BottomNav
          active={state.routes[state.index]?.name ?? "home"}
          onPress={(name) => {
            const route = state.routes.find((item) => item.name === name);
            if (route) navigateToTab(route.key);
          }}
        />
      )}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="projects" />
      <Tabs.Screen name="scan" />
      <Tabs.Screen name="assets" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
