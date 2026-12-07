"use client";

import { useState } from "react";

// The native date input renders in the browser's locale, which we cannot
// change. This shows the company format (dd/MM/yyyy) on top of the real
// input: the native input stays the form field, so the picker, keyboard,
// validation and the ISO value all keep working.

function toDisplay(iso: string, type: "date" | "datetime-local"): string {
  if (!iso) return "";
  const [date, time] = iso.split("T");
  const parts = date.split("-");
  if (parts.length !== 3) return "";
  const [year, month, day] = parts;
  if (!year || !month || !day) return "";
  return type === "datetime-local" && time
    ? `${day}/${month}/${year} ${time.slice(0, 5)}`
    : `${day}/${month}/${year}`;
}

export default function DateField({
  name,
  type,
  value,
  defaultValue = "",
  onChange,
  required,
  ariaInvalid,
}: {
  name: string;
  type: "date" | "datetime-local";
  /** Controlled ISO value; omit for an uncontrolled field. */
  value?: string;
  /** Initial ISO value when uncontrolled. */
  defaultValue?: string;
  /** Called with the ISO value when the user picks or types. */
  onChange?: (value: string) => void;
  required?: boolean;
  ariaInvalid?: boolean;
}) {
  const [draft, setDraft] = useState(defaultValue);
  const iso = value !== undefined ? value : draft;
  const shown = toDisplay(iso ?? "", type);
  const placeholder = type === "date" ? "dd/mm/yyyy" : "dd/mm/yyyy hh:mm";

  return (
    <div className="input relative flex items-center justify-between gap-2 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15">
      <span
        aria-hidden="true"
        className={`min-w-0 truncate ${shown ? "text-ink" : "text-muted"}`}
      >
        {shown || placeholder}
      </span>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-4 w-4 shrink-0 text-muted"
      >
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M8 3v4M16 3v4M3 10h18" />
      </svg>
      <input
        type={type}
        name={name}
        value={iso ?? ""}
        onChange={(event) => {
          const next = event.target.value;
          if (value === undefined) setDraft(next);
          onChange?.(next);
        }}
        onClick={(event) => {
          try {
            event.currentTarget.showPicker?.();
          } catch {
            // Older browser: the input still focuses and accepts typing.
          }
        }}
        required={required}
        aria-invalid={ariaInvalid || undefined}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </div>
  );
}
