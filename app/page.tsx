import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";

// "/" is not a page: send each role to its own home. Mirrors not-found.tsx.
export default async function Home() {
  const profile = await getProfile();
  if (profile?.role === "INV") redirect("/inv/dashboard");
  if (profile?.role === "PM") redirect("/pm");
  if (profile?.role === "PM-INV") redirect("/pm-inv");
  if (profile?.role === "TECH") redirect("/tech");
  redirect("/login");
}
