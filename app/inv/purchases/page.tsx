import Link from "next/link";
import Pagination from "@/components/pagination";
import { createServerClient } from "@/lib/supabase/server";
import { areaBase } from "@/lib/area.server";
import { purchasesHref } from "@/lib/area";
import { formatDate } from "@/lib/when";
import { formatMoney } from "@/lib/locale";
import { EyeIcon } from "@/components/icons";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

type PurchaseRow = {
  id: string;
  invoice_no: string | null;
  purchase_date: string | null;
  total_cost: number | null;
  suppliers: { name: string | null } | null;
};

const PAGE = 50;

// Every vendor invoice, newest first. INV manages them, PM and PM-INV read.
export default async function PurchasesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page } = await searchParams;
  const supabase = await createServerClient();
  const area = await areaBase();
  const pageNumber = Math.max(1, Number(page) || 1);
  const from = (pageNumber - 1) * PAGE;

  const { data, count, error } = await supabase
    .from("purchases")
    .select("id, invoice_no, purchase_date, total_cost, suppliers(name)", {
      count: "exact",
    })
    .order("purchase_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE - 1);
  const rows = (data ?? []) as unknown as PurchaseRow[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const pageHref = (target: number) =>
    `${purchasesHref(area)}?page=${target}`;

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Purchases</h1>
        <p className="muted mt-1">
          {total} {total === 1 ? "purchase" : "purchases"}.
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-negative/15 bg-negative-soft px-4 py-3 text-sm text-negative"
        >
          Could not load purchases.
        </p>
      ) : rows.length === 0 ? (
        <p className="card muted">No purchases recorded yet.</p>
      ) : (
        <section className="card">
          <Table className="w-full min-w-[760px] text-sm">
            <TableHeader className="border-b border-line">
              <TableRow>
                <TableHead className="th">Invoice no</TableHead>
                <TableHead className="th">Supplier / vendor</TableHead>
                <TableHead className="th">Purchase date</TableHead>
                <TableHead className="th">Total cost</TableHead>
                <TableHead className="th">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="row-divide">
              {rows.map((purchase) => (
                <TableRow key={purchase.id}>
                  <TableCell className="td font-medium">
                    <Link
                      href={purchasesHref(area, purchase.id)}
                      className="link-quiet"
                    >
                      {purchase.invoice_no ?? "Purchase"}
                    </Link>
                  </TableCell>
                  <TableCell className="td">{purchase.suppliers?.name ?? "—"}</TableCell>
                  <TableCell className="td whitespace-nowrap text-muted">
                    {formatDate(purchase.purchase_date) ?? "—"}
                  </TableCell>
                  <TableCell className="td">
                    {purchase.total_cost != null
                      ? formatMoney(purchase.total_cost)
                      : "—"}
                  </TableCell>
                  <TableCell className="td text-right">
                    <Link
                      href={purchasesHref(area, purchase.id)}
                      aria-label={`Open ${purchase.invoice_no ?? "purchase"}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-soft hover:text-brand"
                    >
                      <EyeIcon />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}

      <Pagination page={pageNumber} pages={pages} href={pageHref} />
    </div>
  );
}
