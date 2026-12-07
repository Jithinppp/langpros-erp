import { redirect } from "next/navigation";

// The earlier draft used /pm-inv/dashboard. Keep old links working.
export default function Page() {
  redirect("/pm-inv");
}
