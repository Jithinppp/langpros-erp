import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import type { Session, User } from "@supabase/supabase-js";
import { isSupabaseConfigured, rpcMessage, supabase } from "./supabase";
import type { Role } from "./roles";
import { clearProjectCache } from "./project-cache";

export type Profile = {
  id: string;
  full_name: string | null;
  role: Role;
};

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  configured: boolean;
  disabledFeatures: string[];
  isFeatureEnabled: (feature: string) => boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  updateName: (name: string) => Promise<{ error?: string }>;
  refreshProfile: () => Promise<void>;
  refreshFeatures: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [disabledFeatures, setDisabledFeatures] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFeatures = useCallback(async (role: Role | null | undefined) => {
    if (!role || role === "ADMIN") {
      setDisabledFeatures([]);
      return;
    }
    const { data, error } = await supabase
      .from("role_features")
      .select("feature")
      .eq("role", role)
      .eq("enabled", false);
    if (error) {
      // Never lock people out if the feature table is unavailable.
      setDisabledFeatures([]);
      return;
    }
    setDisabledFeatures(
      ((data ?? []) as { feature: string }[]).map((row) => row.feature),
    );
  }, []);

  const loadProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("id", userId)
      .maybeSingle();
    if (error) {
      setProfile(null);
      setDisabledFeatures([]);
      return;
    }
    const next = (data as unknown as Profile | null) ?? null;
    setProfile(next);
    await loadFeatures(next?.role);
  }, [loadFeatures]);

  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user) {
        await loadProfile(data.session.user.id);
      }
      if (mounted) setLoading(false);
    }

    bootstrap();

    const { data: sub } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        if (nextSession?.user) {
          void loadProfile(nextSession.user.id);
        } else {
          setProfile(null);
          setDisabledFeatures([]);
          clearProjectCache();
        }
      },
    );

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  // Refresh role switches when the app comes back from the background.
  useEffect(() => {
    const role = profile?.role;
    if (!role) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void loadFeatures(role);
    });
    return () => sub.remove();
  }, [profile?.role, loadFeatures]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!isSupabaseConfigured) {
        return {
          error:
            "Missing Supabase config. Copy .env.example to .env.local with your project URL and anon key.",
        };
      }
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) return { error: error.message };
      if (data.user) await loadProfile(data.user.id);
      return {};
    },
    [loadProfile],
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    clearProjectCache();
    setProfile(null);
    setDisabledFeatures([]);
    setSession(null);
  }, []);

  const updateName = useCallback(
    async (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return { error: "Name is required." };
      if (trimmed.length > 120) return { error: "Name is too long." };
      const { error } = await supabase.rpc("update_my_full_name", {
        p_full_name: trimmed,
      });
      if (error) return { error: rpcMessage(error) };
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user.id;
      if (userId) await loadProfile(userId);
      return {};
    },
    [loadProfile],
  );

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (userId) await loadProfile(userId);
  }, [loadProfile]);

  const refreshFeatures = useCallback(async () => {
    if (!profile?.role) return;
    await loadFeatures(profile.role);
  }, [loadFeatures, profile?.role]);

  const isFeatureEnabled = useCallback(
    (feature: string) => {
      if (profile?.role === "ADMIN") return true;
      return !disabledFeatures.includes(feature);
    },
    [profile?.role, disabledFeatures],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      configured: isSupabaseConfigured,
      disabledFeatures,
      isFeatureEnabled,
      signIn,
      signOut,
      updateName,
      refreshProfile,
      refreshFeatures,
    }),
    [
      session,
      profile,
      loading,
      disabledFeatures,
      isFeatureEnabled,
      signIn,
      signOut,
      updateName,
      refreshProfile,
      refreshFeatures,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
