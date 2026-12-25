import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isSupabaseConfigured = Boolean(
  url && anonKey && !url.includes("your-project"),
);

export const supabase = createClient(
  url || "https://placeholder.supabase.co",
  anonKey || "placeholder-anon-key",
  {
    auth: {
      storage: AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  },
);

export function exactLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function rpcMessage(error: { message?: string } | null): string {
  const message = error?.message ?? "";
  if (!message) return "That did not work — try again.";
  const known = [
    "Only technicians",
    "not assigned",
    "completed or cancelled",
    "not available",
    "no units available",
    "no units left",
    "Checkout not found",
    "Not your checkout",
    "must be between",
    "not found or already",
    "already confirmed out",
    "gear list",
    "exceeds the",
    "has no units",
    "Only ",
    "permission denied",
    "row-level security",
  ];
  return known.some((part) => message.includes(part)) || message.length < 160
    ? message
    : "That did not work — try again.";
}
