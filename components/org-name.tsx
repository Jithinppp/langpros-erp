import { orgName } from "@/lib/org";

export default function OrgName() {
  return (
    <span className="text-[18px] leading-6 font-medium tracking-[-0.01em] text-ink-black">
      {orgName}
    </span>
  );
}
