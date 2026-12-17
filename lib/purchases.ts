import { formatDate } from "./when";

export type PurchaseChoice =
  | { kind: "none" }
  | { kind: "existing"; id: string }
  | {
      kind: "new";
      supplier_id: string | null;
      invoice_no: string | null;
      purchase_date: string | null;
      total_cost: number | null;
    };

// The add-units form offers both a picker of recent invoices and the fields
// to record a new one; the picker wins when both are filled.
export function purchaseChoice(input: {
  existing: string | null;
  supplier_id: string | null;
  invoice_no: string | null;
  purchase_date: string | null;
  total_cost: number | null;
}): PurchaseChoice {
  if (input.existing) return { kind: "existing", id: input.existing };
  const { supplier_id, invoice_no, purchase_date, total_cost } = input;
  if (
    supplier_id === null &&
    invoice_no === null &&
    purchase_date === null &&
    total_cost === null
  ) {
    return { kind: "none" };
  }
  return { kind: "new", supplier_id, invoice_no, purchase_date, total_cost };
}

// "INV-1 · Bosch · 12/03/2026" with missing parts left out.
export function purchaseLine(p: {
  invoice_no: string | null;
  supplier_name: string | null;
  purchase_date: string | null;
}): string {
  const line = [p.invoice_no, p.supplier_name, formatDate(p.purchase_date)]
    .filter(Boolean)
    .join(" · ");
  return line || "Purchase";
}
