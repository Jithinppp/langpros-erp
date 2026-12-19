import type { ReactNode } from "react";

// The one search field: a GET form with a magnifier input. Header searches
// and per-list filters are the same control; className sizes the form.
export default function SearchBox({
  action,
  placeholder,
  label,
  defaultValue,
  className = "",
  inputClassName = "",
  children,
}: {
  action: string;
  placeholder: string;
  label: string;
  defaultValue?: string;
  className?: string;
  /** Extra classes on the field, e.g. to match taller neighbours. */
  inputClassName?: string;
  /** Hidden inputs that ride along, e.g. filters to preserve. */
  children?: ReactNode;
}) {
  return (
    <form action={action} className={`relative ${className}`.trim()}>
      {children}
      <input
        type="search"
        name="q"
        defaultValue={defaultValue}
        placeholder={placeholder}
        aria-label={label}
        className={`w-full rounded-full border-0 bg-white py-2 pr-4 pl-10 text-sm text-ink shadow-[0_2px_8px_-2px_rgba(0,0,0,0.16)] placeholder:text-quiet focus:outline-none ${inputClassName}`.trim()}
      />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-icon"
      >
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4 4" />
      </svg>
    </form>
  );
}
