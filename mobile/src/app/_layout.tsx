import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "@/lib/auth";
import { NetworkProvider } from "@/lib/network";

export default function RootLayout() {
  return (
    <NetworkProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }} />
      </AuthProvider>
    </NetworkProvider>
  );
}
