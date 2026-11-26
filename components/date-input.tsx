"use client";

import { useState, type InputHTMLAttributes } from "react";

// The browser decides how <input type="date"> looks (often MM/DD/YYYY), so
// the field is text showing DD-MM-YYYY and the ISO value rides in a hidden
// input under the real field name. Server actions keep receiving ISO strings.

function valid(y: number, m: number, d: number): boolean {
  const date = new Date(y, m - 1, d);
  return (
    date.getFullYear() === y &&
    date.getMonth() === m - 1 &&
    date.getDate() === d
  );
}

export function toDisplay(iso: string, withTime: boolean): string {
  if (!iso) return "";
  const [day, time] = iso.split("T");
  const [y, m, d] = day.split("-");
  if (!y || !m || !d) return "";
  const base = `${d}-${m}-${y}`;
  return withTime && time ? `${base} ${time.slice(0, 5)}` : base;
}

export function toIso(text: string, withTime: boolean): string {
  const match = withTime
    ? /^\s*(\d{2})-(\d{2})-(\d{4})(?:[ T](\d{2}):(\d{2}))?\s*$/.exec(text)
    : /^\s*(\d{2})-(\d{2})-(\d{4})\s*$/.exec(text);
  if (!match) return "";
  const [, d, m, y, hh = "00", mm = "00"] = match;
  if (!valid(Number(y), Number(m), Number(d))) return "";
  if (withTime && (Number(hh) > 23 || Number(mm) > 59)) return "";
  return withTime ? `${y}-${m}-${d}T${hh}:${mm}` : `${y}-${m}-${d}`;
}

type Props = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "name" | "type" | "value" | "defaultValue" | "onChange"
> & {
  name?: string;
  /** ISO value: YYYY-MM-DD or YYYY-MM-DDTHH:mm. */
  defaultValue?: string;
  type?: "date" | "datetime-local";
  /** Called with the ISO value as the user types; for live date validation. */
  onChange?: (iso: string) => void;
};

export default function DateInput({
  name,
  defaultValue = "",
  type = "date",
  onChange,
  className = "input",
  placeholder,
  ...rest
}: Props) {
  const withTime = type === "datetime-local";
  const [text, setText] = useState(() => toDisplay(defaultValue, withTime));

  return (
    <>
      <input
        {...rest}
        type="text"
        inputMode="numeric"
        maxLength={withTime ? 16 : 10}
        placeholder={placeholder ?? (withTime ? "DD-MM-YYYY HH:mm" : "DD-MM-YYYY")}
        value={text}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          onChange?.(toIso(next, withTime));
        }}
        className={className}
      />
      {name && <input type="hidden" name={name} value={toIso(text, withTime)} />}
    </>
  );
}
