"use server";

import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";
import { ValidationError, email, requiredText } from "@/lib/validate";
import { logServerError } from "@/lib/errors";

export type LoginState = { error?: string } | undefined;

export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  let mail: string;
  let password: string;
  try {
    mail = email(formData, "email");
    password = requiredText(formData, "password", "Password", 200);
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }

  const supabase = await createServerClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email: mail,
    password,
  });
  if (error || !data.user) {
    logServerError("auth.login", error);
    return { error: "Sign in failed. Check your email and password." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", data.user.id)
    .single();
  const role: Role | null = profile?.role ?? null;

  if (role === "INV") redirect("/inv/dashboard");
  if (role === "TECH") redirect("/tech");
  if (role === "PM") redirect("/pm");
  // Unknown roles land on the access page.
  redirect("/no-access");
}

export async function logout() {
  const supabase = await createServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// The industry default: several machines may hold a session at once;
// this ends all of them in one go, for a lost or shared machine.
export async function signOutEverywhere() {
  const supabase = await createServerClient();
  await supabase.auth.signOut({ scope: "global" });
  redirect("/login");
}
