"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import StatusBadge from "@/components/status-badge";
import { TableRow, TableCell } from "@/components/ui/table";
import type { AssetListItem, AssetListRow } from "@/lib/asset-grouping";

// Shared body for every asset table: serialized units of one model fold into
// a count row and expand to their individual tags; bulk and kits stay single.

function uniqueLocations(rows: AssetListRow[]): string | null {
  const names = new Set(
    rows.map((row) => row.location).filter((name): name is string => Boolean(name)),
  );
  if (names.size === 0) return null;
  if (names.size === 1) return [...names][0];
  return `${names.size} locations`;
}

const STATUS_ORDER: AssetListRow["status"][] = [
  "available",
  "checked_out",
  "in_repair",
  "retired",
  "missing",
];

function statusCounts(rows: AssetListRow[]) {
  const counts = new Map<AssetListRow["status"], number>();
  for (const row of rows) {
    counts.set(row.status, (counts.get(row.status) ?? 0) + 1);
  }
  return STATUS_ORDER.flatMap((status) => {
    const count = counts.get(status);
    return count ? ([[status, count]] as const) : [];
  });
}

function StatusSummary({ rows }: { rows: AssetListRow[] }) {
  const counts = statusCounts(rows);
  if (counts.length === 0) return <span className="text-muted">—</span>;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {counts.map(([status, count], index) => (
        <Fragment key={status}>
          {index > 0 && <span className="text-muted">,</span>}
          <StatusBadge
            status={status}
            label={`${count} ${status.replace("_", " ")}`}
          />
        </Fragment>
      ))}
    </div>
  );
}

function AssetCells({
  row,
  nested,
  link,
}: {
  row: AssetListRow;
  nested?: boolean;
  link?: boolean;
}) {
  return (
    <>
      <TableCell className={`td font-medium text-ink ${nested ? "pl-8" : ""}`}>
        {row.name ?? "—"}
        {row.notes?.map((note) => (
          <span
            key={note.text}
            className={`mt-0.5 block max-w-[34ch] truncate text-xs font-normal ${
              note.accent ? "text-brand" : "text-muted"
            }`}
          >
            {note.text}
          </span>
        ))}
      </TableCell>
      <TableCell className="td w-36 font-mono text-xs text-muted">
        {link ? (
          <Link
            href={row.href}
            aria-label={`Open ${row.name ?? row.tag ?? "asset"}`}
            className="absolute inset-0 rounded-sm focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none focus-visible:ring-inset"
          />
        ) : null}
        <span className="block w-24 truncate" title={row.tag ?? undefined}>
          {row.tag ?? "—"}
        </span>
      </TableCell>
      <TableCell className="td capitalize">{row.kind}</TableCell>
      <TableCell className="td">
        {row.kind === "bulk" ? (
          <span className="badge bg-soft text-muted">{row.serialOrQty}</span>
        ) : (
          row.serialOrQty
        )}
      </TableCell>
      <TableCell className="td">{row.location ?? "—"}</TableCell>
      <TableCell className="td">
        <StatusSummary rows={[row]} />
      </TableCell>
    </>
  );
}

function SingleAssetRow({ row }: { row: AssetListRow }) {
  return (
    <TableRow className="relative">
      <AssetCells row={row} link />
    </TableRow>
  );
}

export default function AssetTableRows({ items }: { items: AssetListItem[] }) {
  const [open, setOpen] = useState<Set<string>>(new Set());

  const toggle = (modelId: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(modelId)) next.delete(modelId);
      else next.add(modelId);
      return next;
    });

  return (
    <>
      {items.map((item) => {
        if (item.kind === "single") {
          return <SingleAssetRow key={item.asset.id} row={item.asset} />;
        }
        const { group } = item;
        const expanded = open.has(group.modelId);
        return (
          <Fragment key={`group:${group.modelId}`}>
            <TableRow>
              <TableCell className="td font-medium text-ink">
                <button
                  type="button"
                  onClick={() => toggle(group.modelId)}
                  aria-expanded={expanded}
                  className="inline-flex items-center gap-1.5 text-left"
                >
                  <ChevronRightIcon
                    aria-hidden="true"
                    className={`size-3.5 shrink-0 text-muted transition-transform ${
                      expanded ? "rotate-90" : ""
                    }`}
                  />
                  {group.label}
                </button>
              </TableCell>
              <TableCell className="td w-36" />
              <TableCell className="td capitalize">serialized</TableCell>
              <TableCell className="td">
                <span className="badge bg-soft text-muted">
                  {group.rows.length}
                </span>
              </TableCell>
              <TableCell className="td">{uniqueLocations(group.rows) ?? "—"}</TableCell>
              <TableCell className="td">
                <StatusSummary rows={group.rows} />
              </TableCell>
            </TableRow>
            {expanded &&
              group.rows.map((row) => (
                <TableRow key={row.id} className="relative">
                  <AssetCells row={row} nested link />
                </TableRow>
              ))}
          </Fragment>
        );
      })}
    </>
  );
}
