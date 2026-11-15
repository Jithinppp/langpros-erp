import type { AssetStatus } from "@/lib/types";

const STYLES: Record<AssetStatus, string> = {
  available: "bg-emerald-50 text-emerald-700",
  checked_out: "bg-brand-soft text-brand",
  in_repair: "bg-amber-50 text-amber-700",
  retired: "bg-page text-muted",
};

export default function StatusBadge({ status }: { status: AssetStatus }) {
  return (
    <span className={`badge ${STYLES[status]}`}>
      {status.replace("_", " ")}
    </span>
  );
}
