import Link from "next/link";
import { getDashboardData } from "@/lib/queries/dashboard";
import { formatWhen } from "@/lib/when";

export default async function DashboardPage() {
  const { stats, lowStockItems, dueMaintenance } = await getDashboardData();

  const cards = [
    { label: "Total assets", value: stats.total },
    { label: "Serialized", value: stats.serialized },
    { label: "Bulk", value: stats.bulk },
    { label: "Kits", value: stats.kit },
    { label: "Low stock", value: stats.lowStock, warn: stats.lowStock > 0 },
    {
      label: "Due maintenance",
      value: stats.dueMaintenance,
      warn: stats.dueMaintenance > 0,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">Inventory</p>
        <h1 className="page-title mt-1">Dashboard</h1>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {cards.map((card) => (
          <div
            key={card.label}
            className="tile flex min-h-[92px] flex-col justify-between gap-3"
          >
            <span className="section-label">{card.label}</span>
            <p
              className={`text-[28px] leading-8 font-semibold tracking-[-0.035em] tabular-nums ${
                card.warn ? "text-amber-700" : "text-ink"
              }`}
            >
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="card-title">Low stock</h2>
            <Link href="/inv/assets?low=1" className="link-quiet">
              View low stock
            </Link>
          </div>

          {lowStockItems.length === 0 ? (
            <p className="muted py-4">Nothing is low.</p>
          ) : (
            <ul className="row-divide">
              {lowStockItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <span className="text-ink">{item.name ?? "Unnamed item"}</span>
                  <span className="font-medium text-amber-700">
                    {item.quantity} left · min {item.min_stock}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="card-title">Due maintenance</h2>
            <Link href="/inv/maintenance" className="link-quiet">
              Open maintenance
            </Link>
          </div>

          {dueMaintenance.length === 0 ? (
            <p className="muted py-4">Nothing due.</p>
          ) : (
            <ul className="row-divide">
              {dueMaintenance.map((schedule) => (
                <li
                  key={schedule.id}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <span className="text-ink">
                    {schedule.assets?.asset_tag ??
                      schedule.assets?.name ??
                      "Unknown asset"}
                    {" — "}
                    {schedule.name}
                  </span>
                  <span className="shrink-0 font-medium text-amber-700">
                    {formatWhen(schedule.next_due_date) ?? "—"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
