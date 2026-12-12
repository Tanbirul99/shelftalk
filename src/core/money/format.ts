/**
 * Money helpers. All amounts are integer minor units (paisa for BDT: ৳1 = 100 paisa).
 * Pure functions: no framework imports (src/core rule).
 */

const CURRENCY_SYMBOLS: Record<string, string> = {
  BDT: "৳",
  USD: "$",
  EUR: "€",
  INR: "₹",
};

export function assertMinor(amountMinor: number): void {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError(`Money must be an integer number of minor units, got ${amountMinor}`);
  }
}

/** Taka (major units, may have up to 2 decimals) → paisa. Rounds half away from zero. */
export function toMinor(major: number): number {
  if (!Number.isFinite(major)) {
    throw new RangeError(`Invalid amount: ${major}`);
  }
  // toPrecision(15) strips binary floating-point noise (e.g. 1.005 * 100 = 100.49999…)
  // before rounding, so typed amounts round the way a person expects.
  const scaled = Number((Math.abs(major) * 100).toPrecision(15));
  const minor = Math.sign(major) * Math.round(scaled);
  return minor === 0 ? 0 : minor; // avoid -0
}

/**
 * Format minor units for display, e.g. 145000 → "৳1,450", 145050 → "৳1,450.50".
 * Whole amounts drop the decimals, which is how BD stores usually show prices.
 */
export function formatMoney(amountMinor: number, currency = "BDT"): string {
  assertMinor(amountMinor);
  const symbol = CURRENCY_SYMBOLS[currency] ?? `${currency} `;
  const negative = amountMinor < 0;
  const abs = Math.abs(amountMinor);
  const major = Math.floor(abs / 100);
  const fraction = abs % 100;
  const majorText = major.toLocaleString("en-US");
  const text = fraction === 0 ? majorText : `${majorText}.${String(fraction).padStart(2, "0")}`;
  return `${negative ? "−" : ""}${symbol}${text}`;
}
