// Shown while a server component fetches. The shell stays; only the content
// area pulses, so navigation never looks like a dead click.
export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="space-y-2">
        <div className="h-3 w-24 animate-pulse rounded bg-line" />
        <div className="h-6 w-48 animate-pulse rounded bg-line" />
      </div>
      <div className="card h-40 animate-pulse bg-soft" />
      <div className="card h-24 animate-pulse bg-soft" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
