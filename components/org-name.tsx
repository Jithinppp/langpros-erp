import { orgName } from "@/lib/org";

export default function OrgName() {
  return (
    <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink">
      {orgName}
    </span>
  );
}
