// Per-deployment locale, set in .env.local when shipping to another region.
// NEXT_PUBLIC_ so server and client components format identically.
const currency = (process.env.NEXT_PUBLIC_CURRENCY || "USD").toUpperCase();
export const CURRENCY = /^[A-Z]{3}$/.test(currency) ? currency : "USD";

export const TIMEZONE = process.env.NEXT_PUBLIC_TIMEZONE || "Asia/Dubai";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: CURRENCY,
});

/** Money is stored as a plain number; show it in the deployment's currency. */
export function formatMoney(value: number | null | undefined): string {
  return value == null ? "—" : money.format(value);
}
