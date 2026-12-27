import { orgName } from "@/lib/org";

export default function OrgName() {
  return (
    <span className="inline-flex items-center gap-2 text-[19px] leading-6 font-bold tracking-[-0.04em] text-ink">
      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-[14px] font-bold text-white">
        {orgName.slice(0, 1).toUpperCase()}
      </span>
      {orgName}
    </span>
  );
}
