/**
 * Client-safe money helpers. Kept separate from `lib/wallet.ts` so client
 * components can format/parse USD without pulling Prisma into the bundle.
 */

export const MAX_ADJUSTMENT_CENTS = 100_000_000; // $1,000,000

/** Parse a USD input (string or number) into positive integer cents. */
export function parseUsdToCents(value: unknown): number | null {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    const cents = Math.round(value * 100);
    return Number.isSafeInteger(cents) && cents > 0 && cents <= MAX_ADJUSTMENT_CENTS
      ? cents
      : null;
  }

  if (typeof value !== "string") return null;

  const normalized = value.trim().replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;

  const [whole, fraction = ""] = normalized.split(".");
  const cents =
    Number(whole) * 100 + Number((fraction + "00").slice(0, 2));

  return Number.isSafeInteger(cents) &&
    cents > 0 &&
    cents <= MAX_ADJUSTMENT_CENTS
    ? cents
    : null;
}

/** Render integer cents as an exact USD amount, e.g. $1,250.00. */
export function formatUsdCents(cents: number): string {
  const safe = Number.isFinite(cents) ? cents : 0;
  return `$${(safe / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function centsToUsd(cents: number): number {
  return Math.round(cents) / 100;
}
