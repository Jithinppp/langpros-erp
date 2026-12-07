// Shared validation for server actions. Keeps bad input from reaching the
// database with a raw Postgres error, and gives the user a readable message.

export class ValidationError extends Error {}

// A literal value as an ilike pattern that only matches itself. `%` and `_`
// are SQL wildcards, so a tag like `REC_1` would otherwise match `REC-1`.
export function exactLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function text(
  form: FormData,
  key: string,
  max = 200,
): string | null {
  const raw = form.get(key);
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (value === "") return null;
  return value.length > max ? value.slice(0, max) : value;
}

export function requiredText(
  form: FormData,
  key: string,
  label: string,
  max = 200,
): string {
  const value = text(form, key, max);
  if (!value) throw new ValidationError(`${label} is required.`);
  return value;
}

export function number(
  form: FormData,
  key: string,
  label: string,
  opts: {
    min?: number;
    max?: number;
    required?: boolean;
    /** The column is an integer, so 2.5 would fail at the database. */
    integer?: boolean;
  } = {},
): number | null {
  const value = text(form, key, 32);
  if (value === null) {
    if (opts.required) throw new ValidationError(`${label} is required.`);
    return null;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new ValidationError(`${label} must be a number.`);
  }
  if (opts.integer && !Number.isInteger(parsed)) {
    throw new ValidationError(`${label} must be a whole number.`);
  }
  if (opts.min !== undefined && parsed < opts.min) {
    throw new ValidationError(`${label} must be ${opts.min} or more.`);
  }
  if (opts.max !== undefined && parsed > opts.max) {
    throw new ValidationError(`${label} must be ${opts.max} or less.`);
  }
  return parsed;
}

export function date(
  form: FormData,
  key: string,
  label: string,
  required = false,
): string | null {
  const value = text(form, key, 10);
  if (value === null) {
    if (required) throw new ValidationError(`${label} is required.`);
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ValidationError(`${label} must be a valid date.`);
  }
  // Date.parse rolls impossible days over (Feb 31 -> Mar 3), so round-trip it.
  const parsed = new Date(`${value}T00:00:00Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    throw new ValidationError(`${label} must be a valid date.`);
  }
  return value;
}

// Project dates come from datetime-local inputs: YYYY-MM-DDTHH:mm(:ss). The
// ordering checks compare strings, so the shape has to be enforced here.
export function dateTime(
  form: FormData,
  key: string,
  label: string,
  required = false,
): string | null {
  const value = text(form, key, 19);
  if (value === null) {
    if (required) throw new ValidationError(`${label} is required.`);
    return null;
  }
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);
  const valid =
    match &&
    (() => {
      const [, day, hh, mm, ss] = match;
      const parsed = new Date(`${day}T00:00:00Z`);
      return (
        !Number.isNaN(parsed.getTime()) &&
        parsed.toISOString().slice(0, 10) === day &&
        Number(hh) <= 23 &&
        Number(mm) <= 59 &&
        (ss === undefined || Number(ss) <= 59)
      );
    })();
  if (!valid) {
    throw new ValidationError(`${label} must be a valid date and time.`);
  }
  return value;
}

export function oneOf<T extends string>(
  form: FormData,
  key: string,
  label: string,
  allowed: readonly T[],
  fallback?: T,
): T {
  const value = text(form, key, 40);
  if (value === null) {
    if (fallback !== undefined) return fallback;
    throw new ValidationError(`${label} is required.`);
  }
  if (!allowed.includes(value as T)) {
    throw new ValidationError(`${label} is not a valid choice.`);
  }
  return value as T;
}

export function email(form: FormData, key: string, label = "Email"): string {
  const value = requiredText(form, key, label, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    throw new ValidationError("Enter a valid email address.");
  }
  return value.toLowerCase();
}
