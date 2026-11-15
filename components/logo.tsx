export default function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="h-8 w-8 text-brand"
        fill="currentColor"
      >
        <circle cx="8.6" cy="8.6" r="5.1" />
        <circle cx="15.4" cy="8.6" r="5.1" opacity="0.75" />
        <circle cx="8.6" cy="15.4" r="5.1" opacity="0.75" />
        <circle cx="15.4" cy="15.4" r="5.1" />
      </svg>
      <span className="text-lg font-semibold tracking-tight text-ink">
        LangPros
      </span>
    </span>
  );
}
