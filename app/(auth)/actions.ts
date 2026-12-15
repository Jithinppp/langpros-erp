"use server";

import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { ValidationError, email, requiredText } from "@/lib/validate";
import { logServerError } from "@/lib/errors";
import { homeFor } from "@/lib/roles";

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
    const detail = error?.message.toLowerCase() ?? "";
    return {
      error: detail.includes("email not confirmed")
        ? "Confirm this account's email in Supabase (Authentication → Users), then sign in."
        : "Sign in failed. Check your email and password.",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", data.user.id)
    .single();
  const role = profile?.role ?? null;
  redirect(role ? homeFor(role) : "/no-access");
}

export async function logout() {
  const supabase = await createServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export type ResetState = { error?: string; sent?: boolean } | undefined;

export async function updatePassword(
  _prev: ResetState,
  formData: FormData,
): Promise<ResetState> {
  let password: string;
  let confirm: string;
  try {
    password = requiredText(formData, "password", "Password", 200);
    confirm = requiredText(formData, "confirm", "Confirm password", 200);
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }
  if (password.length < 8) {
    return { error: "Use at least 8 characters." };
  }
  if (password !== confirm) {
    return { error: "The passwords do not match." };
  }

  const supabase = await createServerClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    logServerError("auth.updatePassword", error);
    return {
      error:
        "Could not set the new password. The reset link may have expired — request a new one.",
    };
  }
  // The recovery session is now a normal one; the root page sends each role home.
  redirect("/");
}
