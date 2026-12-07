import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { homeFor } from "@/lib/roles";
import PmLayout from "@/app/pm/layout";

// The PM-INV area has its own gate; the PM shell it reuses already renders the
// combined PM-INV sidebar for this role.
export default async function PmInvLayout({
  children,
}: {
  children: ReactNode;
}) {
  const profile = await getProfile();
  if (profile?.role !== "PM_INV") {
    redirect(homeFor(profile?.role));
  }
  return <PmLayout>{children}</PmLayout>;
}
