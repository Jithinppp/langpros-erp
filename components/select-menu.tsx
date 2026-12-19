"use client";

import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Option = { value: string; label: string };
type Group = { label: string; options: Option[] };

// Radix Select cannot use an empty string as an item value, so the form's ""
// choice travels through this sentinel and comes back out on the hidden input.
const EMPTY = "__select_empty__";
const encode = (value: string) => (value === "" ? EMPTY : value);
const decode = (value: string) => (value === EMPTY ? "" : value);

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
  const [innerValue, setInnerValue] = useState(defaultValue ?? first);
  const current = value !== undefined ? value : innerValue;
  const allOptions = [
    ...options,
    ...(groups ?? []).flatMap((group) => group.options),
  ];
  const selected = allOptions.find((option) => option.value === current);

  const choose = (next: string) => {
    const decoded = decode(next);
    if (value === undefined) setInnerValue(decoded);
    onChange?.({ target: { value: decoded } });
  };

  const renderOption = (option: Option) => (
    <SelectItem
      key={`${option.value}::${option.label}`}
      value={encode(option.value)}
      className={capitalize ? "capitalize" : undefined}
    >
      {option.label}
    </SelectItem>
  );

  return (
    <div className={`relative ${className ?? ""}`}>
      {name && <input type="hidden" name={name} value={current} />}
      <Select
        value={encode(current)}
        onValueChange={choose}
        onOpenChange={(open) => {
          if (!open) onBlur?.();
        }}
      >
        <SelectTrigger
          disabled={disabled}
          aria-label={ariaLabel}
          className={`${className ? "w-full" : ""} ${
            capitalize ? "capitalize" : ""
          } ${!selected || selected.value === "" ? "text-quiet" : "text-ink"}`}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent position="popper" align="start">
          {options.map(renderOption)}
          {(groups ?? []).map((group) => (
            <SelectGroup key={group.label}>
              <SelectLabel>{group.label}</SelectLabel>
              {group.options.map(renderOption)}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
