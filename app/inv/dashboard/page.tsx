import Link from "next/link";
import { getDashboardData } from "@/lib/queries/dashboard";

const TILES = ["bg-tile-peach", "bg-tile-lilac", "bg-tile-lime", "bg-tile-sky"];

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
        {cards.map((card, index) => (
          <div
            key={card.label}
            className={`tile flex min-h-[132px] flex-col justify-between ${TILES[index % TILES.length]}`}
          >
            <span className="inline-flex w-fit items-center rounded-full bg-white/70 px-2.5 py-1 text-xs font-medium text-ink">
              {card.label}
            </span>
            <div>
              <p
                className={`text-3xl font-semibold tracking-tight sm:text-4xl ${
                  card.warn ? "text-red-700" : "text-ink"
                }`}
              >
                {card.value}
              </p>
              {card.warn && (
                <p className="text-xs font-medium text-red-700/80">
                  Needs attention
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="card-title">Low stock</h2>
            <Link href="/inv/assets?kind=bulk" className="link-quiet">
              View bulk items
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
                  <span className="shrink-0 font-medium text-red-600">
                    {schedule.next_due_date}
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
