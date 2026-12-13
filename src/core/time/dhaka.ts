/**
 * Store dates are entered as calendar days in Bangladesh time (UTC+6, no DST).
 * Stored and compared as UTC instants.
 */
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "2026-12-31" → the UTC instant of 00:00 that day in Dhaka. */
export function startOfDhakaDay(date: string): Date {
  const m = DATE_RE.exec(date);
  if (!m) throw new RangeError(`Expected YYYY-MM-DD, got "${date}"`);
  const utcMidnight = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const result = new Date(utcMidnight - DHAKA_OFFSET_MS);
  if (Number.isNaN(result.getTime()) || toDhakaDateString(result) !== date) {
    throw new RangeError(`Invalid date "${date}"`);
  }
  return result;
}

/** An offer "ending 2026-12-31" runs through that whole day: ends at 00:00 on Jan 1 Dhaka time. */
export function endOfDhakaDayExclusive(date: string): Date {
  return new Date(startOfDhakaDay(date).getTime() + 24 * 60 * 60 * 1000);
}

/** UTC instant → "YYYY-MM-DD" in Dhaka. */
export function toDhakaDateString(instant: Date): string {
  return new Date(instant.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

/** Inverse of endOfDhakaDayExclusive, for showing an end date in a form. */
export function toDhakaEndDateString(endExclusive: Date): string {
  return toDhakaDateString(new Date(endExclusive.getTime() - 1));
}

/** "31 Dec 2026" */
export function formatDhakaDate(instant: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(instant);
}

/** "31 Dec, 4:05 pm" */
export function formatDhakaDateTime(instant: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Dhaka",
  }).format(instant);
}

/** Calendar day "2026-12-31" → "31 Dec" (no time zone involved). */
export function formatDay(date: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}
