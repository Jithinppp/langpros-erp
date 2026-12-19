"use client";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
// Contact persons as name + phone pairs: add a row per person, remove with
// the ✕. Serialized to JSON for the server action by the parent form.
export default function ContactRows({
  value,
  onChange,
  withRole = false,
}: {
  value: { name: string; phone: string; role?: string }[];
  onChange: (rows: { name: string; phone: string; role?: string }[]) => void;
  /** Suppliers record each contact's role; clients do not. */
  withRole?: boolean;
}) {
  const update = (
    index: number,
    field: "name" | "phone" | "role",
    next: string,
  ) =>
    onChange(
      value.map((row, i) => (i === index ? { ...row, [field]: next } : row)),
    );

  return (
    <div>
      <span className="label">Contact persons</span>
      <div className="mt-2 space-y-2">
        {value.length === 0 && (
          <p className="muted text-xs">
            No contacts yet — add the people you actually call.
          </p>
        )}
        {value.map((row, index) => (
          <div key={index} className="flex flex-wrap items-center gap-2">
            <Input
              value={row.name}
              onChange={(event) => update(index, "name", event.target.value)}
              placeholder="Contact name"
              aria-label="Contact name"
              maxLength={120}
              className="input flex-1"
            />
            <Input
              value={row.phone}
              onChange={(event) => update(index, "phone", event.target.value)}
              placeholder="Phone"
              aria-label="Phone"
              maxLength={60}
              className="input flex-1"
            />
            {withRole && (
              <Input
                value={row.role ?? ""}
                onChange={(event) => update(index, "role", event.target.value)}
                placeholder="Role (sales, tech…)"
                aria-label="Role"
                maxLength={80}
                className="input flex-1"
              />
            )}
            <button
              type="button"
              aria-label="Remove contact"
              onClick={() => onChange(value.filter((_, i) => i !== index))}
              className="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-negative-soft hover:text-negative"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <Button variant="secondary"
        type="button"
        onClick={() => onChange([...value, { name: "", phone: "" }])}
        className="btn-ghost mt-3"
      >
        + Add contact
      </Button>
    </div>
  );
}
