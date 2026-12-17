import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { areaBase } from "@/lib/area.server";
import { purchasesHref } from "@/lib/area";
import { formatDate } from "@/lib/when";
import { formatMoney } from "@/lib/locale";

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
        <section className="card-flush overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line">
              <tr>
                <th className="th">Invoice no</th>
                <th className="th">Supplier / vendor</th>
                <th className="th">Purchase date</th>
                <th className="th">Total cost</th>
              </tr>
            </thead>
            <tbody className="row-divide">
              {rows.map((purchase) => (
                <tr key={purchase.id}>
                  <td className="td font-medium">
                    <Link
                      href={purchasesHref(area, purchase.id)}
                      className="link-quiet"
                    >
                      {purchase.invoice_no ?? "Purchase"}
                    </Link>
                  </td>
                  <td className="td">{purchase.suppliers?.name ?? "—"}</td>
                  <td className="td whitespace-nowrap text-muted">
                    {formatDate(purchase.purchase_date) ?? "—"}
                  </td>
                  <td className="td">
                    {purchase.total_cost != null
                      ? formatMoney(purchase.total_cost)
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-between">
          {pageNumber > 1 ? (
            <Link href={pageHref(pageNumber - 1)} className="btn-ghost">
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="muted">
            Page {pageNumber} of {pages}
          </span>
          {pageNumber < pages ? (
            <Link href={pageHref(pageNumber + 1)} className="btn-ghost">
              Next
            </Link>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  );
}
