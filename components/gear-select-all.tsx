"use client";

import { useEffect, useRef } from "react";
import { GEAR_BULK_FORM_ID } from "@/components/gear-bulk-remove";

export default function GearSelectAll({
  formId = GEAR_BULK_FORM_ID,
  inputName = "line_ids",
}: {
  formId?: string;
  inputName?: string;
} = {}) {
  const ref = useRef<HTMLInputElement>(null);
  const selector = `input[form="${formId}"][name="${inputName}"]`;

  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const sync = () => {
      const boxes = Array.from(
        document.querySelectorAll<HTMLInputElement>(selector),
      );
      const checked = boxes.filter((input) => input.checked).length;
      box.checked = boxes.length > 0 && checked === boxes.length;
      box.indeterminate = checked > 0 && checked < boxes.length;
    };
    sync();
    document.addEventListener("change", sync);
    return () => document.removeEventListener("change", sync);
  }, [selector]);

  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label="Select all"
      className="h-4 w-4 accent-brand"
      onChange={(event) => {
        const checked = event.target.checked;
        document
          .querySelectorAll<HTMLInputElement>(selector)
          .forEach((input) => {
            input.checked = checked;
          });
        event.target.indeterminate = false;
        document.dispatchEvent(new Event("change"));
      }}
    />
  );
}
