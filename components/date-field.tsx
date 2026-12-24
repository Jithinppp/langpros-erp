"use client";

import { useMemo, useState } from "react";
import DatePicker from "react-datepicker";
import {
  formatDateInput,
  parseDateInput,
  type DateInputType,
} from "@/lib/date-input";

// Shared calendar field: styled react-datepicker with a hidden ISO input so
// the server keeps receiving YYYY-MM-DD / YYYY-MM-DDTHH:mm wall-clock values.
export default function DateField({
  name,
  type,
  value,
  defaultValue = "",
  onChange,
  minDate,
  maxDate,
  required,
  ariaInvalid,
}: {
  name: string;
  type: DateInputType;
  /** Controlled ISO value; omit for an uncontrolled field. */
  value?: string;
  /** Initial ISO value when uncontrolled. */
  defaultValue?: string;
  /** Called with the ISO value when the user picks or types. */
  onChange?: (value: string) => void;
  /** Earliest selectable ISO date for this field. */
  minDate?: string;
  /** Latest selectable ISO date for this field. */
  maxDate?: string;
  required?: boolean;
  ariaInvalid?: boolean;
}) {
  const [draft, setDraft] = useState(defaultValue);
  const iso = value !== undefined ? value : draft;
  const selected = useMemo(() => parseDateInput(iso, type), [iso, type]);
  const min = useMemo(
    () => parseDateInput(minDate, type) ?? undefined,
    [minDate, type],
  );
  const max = useMemo(
    () => parseDateInput(maxDate, type) ?? undefined,
    [maxDate, type],
  );

  const handleChange = (date: Date | null) => {
    const next = date ? formatDateInput(date, type) : "";
    if (value === undefined) setDraft(next);
    onChange?.(next);
  };

  const isDateTime = type === "datetime-local";

  return (
    <div className="date-field relative">
      <DatePicker
        selected={selected}
        onChange={handleChange}
        minDate={min}
        maxDate={max}
        dateFormat={isDateTime ? "dd-MM-yyyy HH:mm" : "dd-MM-yyyy"}
        placeholderText={isDateTime ? "dd-mm-yyyy HH:mm" : "dd-mm-yyyy"}
        showTimeSelect={isDateTime}
        timeFormat="HH:mm"
        timeIntervals={15}
        timeCaption="Time"
        isClearable
        clearButtonTitle="Clear"
        ariaLabelClose={`Clear ${name}`}
        calendarClassName="erp-datepicker"
        popperClassName="erp-datepicker-popper"
        showPopperArrow={false}
        className="input w-full pr-16"
        required={required}
        aria-invalid={ariaInvalid ? "true" : undefined}
        autoComplete="off"
      />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3.5 z-10 h-4 w-4 -translate-y-1/2 text-muted"
      >
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M8 3v4M16 3v4M3 10h18" />
      </svg>
      <input type="hidden" name={name} value={iso} />
    </div>
  );
}
