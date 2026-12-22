import type { AssetStatus } from "@/lib/types";
import { Badge } from "@/components/ui/badge";

const STYLES: Record<AssetStatus, string> = {
  available: "bg-positive-soft text-positive",
  checked_out: "bg-info-soft text-info",
  in_repair: "bg-warning-soft text-warning",
  retired: "bg-page text-muted",
  missing: "bg-negative-soft text-negative font-medium",
};

export default function StatusBadge({
  status,
  label,
}: {
  status: AssetStatus;
  label?: string;
}) {
  return (
    <Badge
      variant="secondary"
      className={`capitalize ${STYLES[status]}`}
    >
      {label ?? status.replace("_", " ")}
    </Badge>
  );
}
