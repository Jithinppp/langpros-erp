"use client";

import { useState } from "react";
import { PROJECT_COLORS, AUTO_COLOR } from "@/lib/colors";

// A small swatch row: Auto (rotate by job number) or a fixed colour.
export default function ColorPicker({
  name,
  defaultValue = AUTO_COLOR,
}: {
  name: string;
  defaultValue?: string;
}) {
  const [color, setColor] = useState(defaultValue);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input type="hidden" name={name} value={color} />
      <button
        type="button"
        onClick={() => setColor(AUTO_COLOR)}
        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
          color === AUTO_COLOR
            ? "border-brand bg-brand-soft text-brand"
            : "border-line bg-white text-muted hover:bg-page"
        }`}
      >
        Auto
      </button>
      {PROJECT_COLORS.map((option) => (
        <button
          key={option}
          type="button"
          aria-label={option}
          onClick={() => setColor(option)}
          style={{ backgroundColor: option }}
          className={`h-6 w-6 rounded-full border border-line transition-shadow ${
            color === option
              ? "ring-2 ring-offset-2 ring-brand"
              : "hover:ring-1 hover:ring-offset-1 hover:ring-muted/40"
          }`}
        />
      ))}
    </div>
  );
}
