import { describe, expect, it } from "vitest";
import {
  endOfDhakaDayExclusive,
  formatDhakaDate,
  startOfDhakaDay,
  toDhakaDateString,
  toDhakaEndDateString,
} from "./dhaka";

describe("Dhaka dates", () => {
  it("maps a calendar day to its UTC start (UTC+6)", () => {
    expect(startOfDhakaDay("2026-12-31").toISOString()).toBe("2026-12-30T18:00:00.000Z");
    expect(endOfDhakaDayExclusive("2026-12-31").toISOString()).toBe("2026-12-31T18:00:00.000Z");
  });

  it("converts instants back to Dhaka calendar days", () => {
    expect(toDhakaDateString(new Date("2026-12-31T17:59:59Z"))).toBe("2026-12-31");
    expect(toDhakaDateString(new Date("2026-12-31T18:00:00Z"))).toBe("2027-01-01");
    expect(toDhakaEndDateString(endOfDhakaDayExclusive("2026-02-28"))).toBe("2026-02-28");
  });

  it("rejects malformed and impossible dates", () => {
    expect(() => startOfDhakaDay("31/12/2026")).toThrow(RangeError);
    expect(() => startOfDhakaDay("2026-02-30")).toThrow(RangeError);
  });

  it("formats for display in Dhaka time", () => {
    expect(formatDhakaDate(new Date("2026-12-31T18:30:00Z"))).toBe("1 Jan 2027");
  });
});
