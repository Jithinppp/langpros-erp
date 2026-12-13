import type { AssetStatus } from "@/lib/types";

const STYLES: Record<AssetStatus, string> = {
  available: "bg-positive-soft text-positive",
  checked_out: "bg-brand-soft text-brand",
  in_repair: "bg-warning-soft text-warning",
  retired: "bg-page text-muted",
  missing: "bg-negative-soft text-negative font-medium",
};

export default function StatusBadge({ status }: { status: AssetStatus }) {
  return (
    <span className={`badge ${STYLES[status]}`}>
      {status.replace("_", " ")}
    </span>
  );
}
