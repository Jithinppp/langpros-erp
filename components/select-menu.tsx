"use client";

import { useEffect, useId, useRef, useState } from "react";

type Option = { value: string; label: string };

// In-app dropdown styled like the rest of the forms (and the asset picker)
// instead of the OS select popup, which renders huge and detached inside modals.
export default function SelectMenu({
  name,
  value,
  defaultValue = "",
  options,
  onChange,
  onBlur,
  placeholder = "Select…",
  disabled = false,
  ariaLabel,
}: {
  name?: string;
  /** Controlled value; omit to let the menu track its own value. */
  value?: string;
  defaultValue?: string;
  options: Option[];
  onChange?: (event: { target: { value: string } }) => void;
  onBlur?: () => void;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [innerValue, setInnerValue] = useState(defaultValue);
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = value !== undefined ? value : innerValue;
  const selected = options.find((option) => option.value === current);
  const muted = !selected || selected.value === "";

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!box.current?.contains(event.target as Node)) {
        setOpen(false);
        onBlur?.();
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open, onBlur]);

  const choose = (next: string) => {
    if (value === undefined) setInnerValue(next);
    onChange?.({ target: { value: next } });
    setOpen(false);
    onBlur?.();
  };

  return (
    <div
      ref={box}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
          onBlur?.();
        }
      }}
    >
      {name && <input type="hidden" name={name} value={current} />}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        className="input flex items-center justify-between gap-2 text-left"
      >
        <span className={`min-w-0 truncate ${muted ? "text-muted" : "text-ink"}`}>
          {selected?.label ?? placeholder}
        </span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          className="mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-line bg-white py-1 shadow-[0_12px_32px_rgba(16,17,20,0.12)]"
        >
          {options.map((option) => (
            <li key={option.value || "__empty"}>
              <button
                type="button"
                role="option"
                aria-selected={option.value === current}
                onClick={() => choose(option.value)}
                className={`block w-full px-3 py-2 text-left text-[13px] transition-colors hover:bg-page ${
                  option.value === current
                    ? "bg-page font-medium text-brand"
                    : "text-ink"
                }`}
              >
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
