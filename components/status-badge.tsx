import type { AssetStatus } from "@/lib/types";

const STYLES: Record<AssetStatus, string> = {
  available: "bg-positive-soft text-positive",
  checked_out: "bg-brand-soft text-brand",
  in_repair: "bg-warning-soft text-warning",
  retired: "bg-page text-muted",
  missing: "bg-negative-soft text-negative font-medium",
};

const DOTS: Record<AssetStatus, string> = {
  available: "bg-positive",
  checked_out: "bg-brand",
  in_repair: "bg-warning",
  retired: "bg-muted",
  missing: "bg-negative",
};

export default function StatusBadge({ status }: { status: AssetStatus }) {
  return (
    <span className={`badge rounded-full pr-2 capitalize ${STYLES[status]}`}>
      <span
        aria-hidden="true"
        className={`mr-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${DOTS[status]}`}
      />
      {status.replace("_", " ")}
    </span>
  );
}
