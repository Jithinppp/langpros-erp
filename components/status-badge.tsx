import type { AssetStatus } from "@/lib/types";
import { Badge } from "@/components/ui/badge";

const STYLES: Record<AssetStatus, string> = {
  available: "bg-positive-soft text-positive",
  checked_out: "bg-info-soft text-info",
  in_repair: "bg-warning-soft text-warning",
  retired: "bg-page text-muted",
  missing: "bg-negative-soft text-negative font-medium",
};

const DOTS: Record<AssetStatus, string> = {
  available: "bg-positive",
  checked_out: "bg-info",
  in_repair: "bg-warning",
  retired: "bg-muted",
  missing: "bg-negative",
};

export default function StatusBadge({
  status,
  count,
}: {
  status: AssetStatus;
  count?: number;
}) {
  return (
    <Badge
      variant="secondary"
      className={`gap-1.5 pr-2.5 capitalize ${STYLES[status]}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOTS[status]}`}
      />
      {status.replace("_", " ")}
      {count != null ? ` ×${count}` : null}
    </Badge>
  );
}
