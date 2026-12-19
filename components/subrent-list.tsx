"use client";

import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { useState } from "react";
import ConfirmAction from "@/components/confirm-action";
import DetailEditModal from "@/components/entity-modal";
import SubrentFields from "@/components/subrent-fields";
import { useAreaHref } from "@/components/use-area-href";
import {
  archiveSubrentItem,
  archiveSubrentItems,
} from "@/app/inv/subrent/actions";
import { formatMoney } from "@/lib/locale";
import DetailGrid from "@/components/detail-grid";
import { EyeIcon, TrashIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export type SubrentRow = {
  id: string;
  model_id: string;
  quantity: number;
  rental_rate: number | null;
  supplier_id: string | null;
  industry_details: string | null;
  status: string;
  models: {
    name: string | null;
    make: string | null;
    category_id: string | null;
  } | null;
  suppliers: { name: string | null } | null;
};

const STATUS_STYLES: Record<string, string> = {
  active: "bg-positive-soft text-positive capitalize",
  depleted: "bg-warning-soft text-warning capitalize",
  returned: "bg-page text-muted capitalize",
};

// Sub-rented rows with tick selection for bulk archive, like the suppliers table.
export default function SubrentList({
  items,
  categoryOptions,
  supplierOptions,
  canDelete,
}: {
  items: SubrentRow[];
  categoryOptions: { id: string; path: string }[];
  supplierOptions: { id: string; name: string }[];
  canDelete: boolean;
}) {
  const areaLink = useAreaHref();
  const refreshHref = areaLink("/inv/subrent");
  const [selected, setSelected] = useState<string[]>([]);

  const catById = new Map(categoryOptions.map((row) => [row.id, row.path]));
  const catLabel = (id: string | null) => (id ? catById.get(id) ?? "—" : "—");

  const present = new Set(items.map((item) => item.id));
  const chosen = selected.filter((id) => present.has(id));
  const allChosen = items.length > 0 && chosen.length === items.length;

  const toggle = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );

  return (
    <>
      {canDelete && chosen.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-page px-3 py-2">
          <span className="text-sm text-ink">{chosen.length} selected</span>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm"
              type="button"
              onClick={() => setSelected([])}
              className="btn-small"
            >
              Clear
            </Button>
            <ConfirmAction
              action={archiveSubrentItems}
              toast="removed"
              refreshHref={refreshHref}
              hidden={{ ids: chosen.join(",") }}
              trigger={
                <>
                  <TrashIcon />
                  Archive selected
                </>
              }
              triggerClassName="btn-small"
              triggerLabel={`Archive ${chosen.length} selected sub-rented items`}
              title={`Archive ${chosen.length} sub-rented item${chosen.length === 1 ? "" : "s"}?`}
              description="Moves the selected items to Archived and hides them from project pickers. Project lines already created from them stay in history; permanent delete is on the Archived page."
              confirmLabel="Archive items"
            />
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <Table className="w-full table-fixed text-sm">
          <TableHeader className="border-b border-line">
            <TableRow>
              {canDelete && (
                <TableHead className="th w-12">
                  <input
                    type="checkbox"
                    checked={allChosen}
                    onChange={() =>
                      setSelected(allChosen ? [] : items.map((item) => item.id))
                    }
                    aria-label="Select all sub-rented items"
                    className="h-4 w-4 accent-brand"
                    ref={(element) => {
                      if (element) {
                        element.indeterminate = chosen.length > 0 && !allChosen;
                      }
                    }}
                  />
                </TableHead>
              )}
              <TableHead className="th">Model</TableHead>
              <TableHead className="th w-[20%]">Category</TableHead>
              <TableHead className="th w-[8%]">Qty</TableHead>
              <TableHead className="th w-[12%]">Rate</TableHead>
              <TableHead className="th w-[18%]">Supplier</TableHead>
              <TableHead className="th w-[11%]">Status</TableHead>
              <TableHead className="th w-24">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="row-divide">
            {items.map((item) => {
              const modelName = item.models?.name ?? item.models?.make ?? "—";
              const supplierName = item.suppliers?.name ?? "—";
              const category = catLabel(item.models?.category_id ?? null);
              const statusStyle =
                STATUS_STYLES[item.status] ?? "bg-page text-muted";
              return (
                <TableRow
                  key={item.id}
                  className="transition-colors hover:bg-row-hover"
                >
                  {canDelete && (
                    <TableCell className="td w-12">
                      <input
                        type="checkbox"
                        checked={chosen.includes(item.id)}
                        onChange={() => toggle(item.id)}
                        aria-label={`Select ${modelName}`}
                        className="h-4 w-4 accent-brand"
                      />
                    </TableCell>
                  )}
                  <TableCell className="td font-medium text-ink">
                    <span className="block truncate">{modelName}</span>
                    {item.models?.make && item.models.name && (
                      <span className="mt-0.5 block truncate text-xs font-normal text-muted">
                        {item.models.make}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="td truncate">{category}</TableCell>
                  <TableCell className="td">{item.quantity}</TableCell>
                  <TableCell className="td truncate">
                    {formatMoney(item.rental_rate)}
                  </TableCell>
                  <TableCell className="td truncate">{supplierName}</TableCell>
                  <TableCell className="td">
                    <Badge variant="secondary" className={`badge ${statusStyle}`}>
                      {item.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="td text-right whitespace-nowrap">
                    <DetailEditModal
                      wrapperClassName="contents"
                      buttonClassName="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-brand"
                      title={modelName}
                      trigger={
                        <>
                          <EyeIcon />
                          <span className="sr-only">View {modelName}</span>
                        </>
                      }
                      detail={
                        <DetailGrid
                          columns={2}
                          rows={[
                            {
                              label: "Model",
                              value:
                                [item.models?.make, item.models?.name]
                                  .filter(Boolean)
                                  .join(" ") || "—",
                              icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" /></svg>,
                            },
                            { label: "Category", value: category, icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01" /></svg> },
                            { label: "Quantity", value: item.quantity, icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M4 4h16v16H4zM4 9h16M9 4v16" /></svg> },
                            { label: "Rental rate", value: formatMoney(item.rental_rate), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg> },
                            { label: "Rented from", value: supplierName, icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4M9 9h1M9 13h1M9 17h1" /></svg> },
                            { label: "Status", value: <Badge variant="secondary" className={`badge ${statusStyle}`}>{item.status}</Badge>, icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4L12 14.01l-3-3" /></svg> },
                            { label: "Industry details", value: item.industry_details ?? "—", icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8" /></svg> },
                          ]}
                        />
                      }
                      edit={
                        <SubrentFields
                          item={{
                            id: item.id,
                            model_id: item.model_id,
                            category_id: item.models?.category_id ?? null,
                            quantity: item.quantity,
                            rental_rate: item.rental_rate,
                            supplier_id: item.supplier_id,
                            industry_details: item.industry_details,
                            status: item.status,
                          }}
                          categories={categoryOptions}
                          suppliers={supplierOptions}
                        />
                      }
                    />
                    {canDelete && (
                      <ConfirmAction
                        action={archiveSubrentItem}
                        hidden={{ id: item.id }}
                        trigger={<TrashIcon />}
                        triggerClassName="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-negative-soft hover:text-negative"
                        triggerLabel={`Archive ${modelName}`}
                        title={`Archive ${modelName}?`}
                        description="Moves this sub-rented item to Archived and hides it from project pickers. Project lines already created from it stay in history; permanent delete is on the Archived page."
                      />
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
