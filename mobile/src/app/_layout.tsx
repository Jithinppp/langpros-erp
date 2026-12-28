import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import * as SplashScreen from "expo-splash-screen";
import {
  GoogleSansFlex_300Light,
  GoogleSansFlex_400Regular,
  GoogleSansFlex_500Medium,
  useFonts,
} from "@expo-google-fonts/google-sans-flex";
import { AuthProvider } from "@/lib/auth";
import { NetworkProvider } from "@/lib/network";
import { colors } from "@/lib/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    GoogleSansFlex_300Light,
    GoogleSansFlex_400Regular,
    GoogleSansFlex_500Medium,
  });

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.page).catch(() => {});
  }, []);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <NetworkProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.page },
          }}
        />
      </AuthProvider>
    </NetworkProvider>
  );
}
