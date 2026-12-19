"use client";

import { useEffect, useId, useRef, useState } from "react";

type Option = { value: string; label: string };
type Group = { label: string; options: Option[] };

// In-app dropdown styled like the rest of the forms (and the asset picker)
// instead of the OS select popup, which renders huge and detached inside modals.
export default function SelectMenu({
  name,
  value,
  defaultValue,
  options = [],
  groups,
  onChange,
  onBlur,
  placeholder = "Select…",
  disabled = false,
  capitalize = false,
  ariaLabel,
  className,
}: {
  name?: string;
  /** Controlled value; omit to let the menu track its own value. */
  value?: string;
  defaultValue?: string;
  options?: Option[];
  groups?: Group[];
  onChange?: (event: { target: { value: string } }) => void;
  onBlur?: () => void;
  placeholder?: string;
  disabled?: boolean;
  capitalize?: boolean;
  ariaLabel?: string;
  /** Sizing classes for the wrapper (e.g. w-40 in a flex row). */
  className?: string;
}) {
  const first = options[0]?.value ?? groups?.[0]?.options[0]?.value ?? "";
  const [open, setOpen] = useState(false);
  const [innerValue, setInnerValue] = useState(defaultValue ?? first);
  const [listPos, setListPos] = useState({ top: 0, left: 0, minWidth: 0 });
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const current = value !== undefined ? value : innerValue;
  const allOptions = [
    ...options,
    ...(groups ?? []).flatMap((group) => group.options),
  ];
  const selected = allOptions.find((option) => option.value === current);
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

  const toggle = () => {
    if (!open) {
      const rect = trigger.current?.getBoundingClientRect();
      if (rect) {
        setListPos({
          top: rect.bottom + 4,
          left: rect.left,
          minWidth: Math.max(rect.width, 192),
        });
      }
    }
    setOpen((prev) => !prev);
  };

  const renderOption = (option: Option) => (
    <li key={`${option.value}::${option.label}`}>
      <button
        type="button"
        role="option"
        aria-selected={option.value === current}
        onClick={() => choose(option.value)}
        className={`block w-full px-3 py-2 text-left text-[13px] transition-colors hover:bg-page ${
          option.value === current
            ? "bg-page font-medium text-brand"
            : "text-ink"
        } ${capitalize ? "capitalize" : ""}`}
      >
        {option.label}
      </button>
    </li>
  );

  return (
    <div ref={box} className={`relative ${className ?? ""}`}>
      {name && <input type="hidden" name={name} value={current} />}
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        onClick={toggle}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        className={`input flex items-center justify-between gap-2 text-left ${
          capitalize ? "capitalize" : ""
        }`}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
            onBlur?.();
          }
        }}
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
          aria-label={ariaLabel}
          style={{
            position: "fixed",
            top: listPos.top,
            left: listPos.left,
            minWidth: listPos.minWidth,
          }}
          className="z-30 max-h-64 w-max max-w-[min(24rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-line bg-white py-1 shadow-[0_12px_32px_rgba(16,17,20,0.12)]"
        >
          {options.map(renderOption)}
          {(groups ?? []).map((group) => (
            <li key={group.label} role="presentation">
              <div className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-muted uppercase">
                {group.label}
              </div>
              <ul role="group" aria-label={group.label}>
                {group.options.map(renderOption)}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
