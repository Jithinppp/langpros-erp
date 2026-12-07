import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { homeFor } from "@/lib/roles";

// "/" is not a page: send each role to its own home. Mirrors not-found.tsx.
export default async function Home() {
  const profile = await getProfile();
  redirect(homeFor(profile?.role));
}
