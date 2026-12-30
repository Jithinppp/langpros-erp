import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import type { ReactNode } from "react";

type Cell = { content: ReactNode; className?: string };

// Archived rows are kept for history and audit. No delete action here: the
// app's only delete path is archive, so archived records stay read-only.
export default function ArchivedTable({
  columns,
  rows,
}: {
  columns: string[];
  rows: { id: string; label: string; cells: Cell[] }[];
}) {
  return (
    <div className="overflow-x-auto">
      <Table className="w-full min-w-[820px] text-sm">
        <TableHeader className="border-b border-line">
          <TableRow>
            {columns.map((label) => (
              <TableHead key={label} className="th">
                {label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody className="row-divide">
          {rows.map((row) => (
            <TableRow key={row.id}>
              {row.cells.map((cell, index) => (
                <TableCell
                  key={index}
                  className={cell.className ? `td ${cell.className}` : "td"}
                >
                  {cell.content}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
