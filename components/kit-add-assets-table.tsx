"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { addKitItemsByModel, type KitFormState } from "@/app/inv/kits/actions";
import { pushReceipt } from "@/components/receipt";
import { PlusIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

export type KitAssetGroup = {
  key: string;
  modelId: string | null;
  label: string;
  make: string | null;
  free: number;
};

function quantityError(text: string, max: number): string | null {
  const value = Number(text.trim());
  if (text.trim() === "" || !Number.isInteger(value) || value < 1) {
    return "invalid";
  }
  if (value > max) return "invalid";
  return null;
}

export default function KitAddAssetsTable({
  kitId,
  groups,
}: {
  kitId: string;
  groups: KitAssetGroup[];
}) {
  return (
    <div className="overflow-x-auto">
      <Table className="w-full min-w-[560px] text-sm">
        <TableHeader>
          <TableRow className="text-left">
            <TableHead className="th">Model</TableHead>
            <TableHead className="th">Make</TableHead>
            <TableHead className="th">Availability</TableHead>
            <TableHead className="th text-right">Add</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="row-divide">
          {groups.map((group) => (
            <KitAssetGroupRow key={group.key} kitId={kitId} group={group} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function KitAssetGroupRow({
  kitId,
  group,
}: {
  kitId: string;
  group: KitAssetGroup;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState("1");
  const invalid = quantityError(draft, group.free) !== null;
  const [state, formAction, pending] = useActionState<KitFormState, FormData>(
    async (prev, formData) => {
      const result = await addKitItemsByModel(prev, formData);
      if (result && !result.error) {
        pushReceipt(result.receipt ?? "Added to kit");
        setDraft("1");
        router.refresh();
      }
      return result;
    },
    undefined,
  );

  return (
    <TableRow>
      <TableCell className="td font-medium text-ink">
        {group.label}
        <span className="mt-0.5 block text-xs font-normal text-muted">
          serialized
        </span>
      </TableCell>
      <TableCell className="td text-muted">{group.make ?? "—"}</TableCell>
      <TableCell className="td">
        <Badge variant="secondary" className="badge bg-positive-soft text-positive">
          {group.free} free
        </Badge>
      </TableCell>
      <TableCell className="td text-right">
        <form action={formAction} className="inline-flex flex-col items-end gap-1">
          <input type="hidden" name="kit_id" value={kitId} />
          <input type="hidden" name="model_id" value={group.modelId ?? ""} />
          <div className="flex items-center justify-end gap-2">
            <Input
              name="quantity"
              type="number"
              min={1}
              max={group.free}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="e.g. 1"
              required
              aria-label={`Quantity of ${group.label}`}
              aria-invalid={invalid ? true : undefined}
              title={invalid ? `Enter 1 to ${group.free}` : undefined}
              className={`w-20 ${
                invalid
                  ? "outline-2 outline-offset-2 outline-negative focus-visible:outline-negative"
                  : ""
              }`}
            />
            <button
              disabled={pending || invalid}
              aria-label={`Add ${group.label} to kit`}
              title={`Add ${group.label} to kit`}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-brand disabled:opacity-50"
            >
              <PlusIcon />
            </button>
          </div>
          {state?.error && (
            <p role="alert" className="text-right text-xs text-negative">
              {state.error}
            </p>
          )}
        </form>
      </TableCell>
    </TableRow>
  );
}
