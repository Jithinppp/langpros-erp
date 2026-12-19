export type StatItem = {
  label: string;
  value: number | string;
  warn?: boolean;
};

// One connected summary strip with hairline dividers, instead of a grid of
// floating metric cards.
export default function StatStrip({
  items,
  className = "sm:grid-cols-3 lg:grid-cols-6",
}: {
  items: StatItem[];
  className?: string;
}) {
  return (
    <dl
      className={`grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line ${className}`}
    >
      {items.map((item) => (
        <div key={item.label} className="bg-white px-4 py-3.5">
          <dt className="section-label">{item.label}</dt>
          <dd
            className={`mt-1.5 text-[28px] leading-8 font-semibold tracking-[-0.035em] tabular-nums ${
              item.warn ? "text-warning" : "text-ink"
            }`}
          >
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
