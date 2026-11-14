import Link from "next/link";
import { getDashboardData } from "@/lib/queries/dashboard";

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
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
        Dashboard
      </h1>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {cards.map((c) => (
          <div
            key={c.label}
            className="rounded-xl border border-zinc-200 bg-white p-4"
          >
            <p className="text-sm text-zinc-500">{c.label}</p>
            <p
              className={`mt-1 text-2xl font-semibold ${
                c.warn ? "text-amber-600" : "text-zinc-900"
              }`}
            >
              {c.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-zinc-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold text-zinc-900">
            Low stock
          </h2>
          {lowStockItems.length === 0 ? (
            <p className="text-sm text-zinc-500">Nothing is low.</p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {lowStockItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between py-2 text-sm"
                >
                  <span className="text-zinc-800">
                    {item.name ?? "Unnamed item"}
                  </span>
                  <span className="font-medium text-amber-600">
                    {item.quantity} left (min {item.min_stock})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold text-zinc-900">
            Due maintenance
          </h2>
          {dueMaintenance.length === 0 ? (
            <p className="text-sm text-zinc-500">Nothing due.</p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {dueMaintenance.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center justify-between py-2 text-sm"
                >
                  <span className="text-zinc-800">
                    {s.assets?.asset_tag ?? s.assets?.name ?? "Unknown asset"}
                    {" — "}
                    {s.name}
                  </span>
                  <span className="font-medium text-red-600">
                    due {s.next_due_date}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className="text-sm text-zinc-500">
        Manage gear in{" "}
        <Link href="/inv/assets" className="font-medium underline">
          Assets
        </Link>
        .
      </p>
    </div>
  );
}
