"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { logServerError } from "@/lib/errors";
import { ValidationError, requiredText } from "@/lib/validate";

export type ProfileNameState =
  | { error?: string; receipt?: string }
  | undefined;

export async function updateMyName(
  _prev: ProfileNameState,
  formData: FormData,
): Promise<ProfileNameState> {
  const profile = await getProfile();
  if (!profile) return { error: "Sign in again to change your name." };

  let fullName: string;
  try {
    fullName = requiredText(formData, "full_name", "Full name", 120);
  } catch (err) {
    if (err instanceof ValidationError) return { error: err.message };
    throw err;
  }

  const supabase = await createServerClient();
  const { error } = await supabase.rpc("update_my_full_name", {
    p_full_name: fullName,
  });
  if (error) {
    logServerError("profile.updateName", error);
    return { error: "Could not update your name." };
  }

  revalidatePath("/", "layout");
  return { receipt: "Name updated" };
}
