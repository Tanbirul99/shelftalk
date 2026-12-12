import { describe, expect, it } from "vitest";
import { formatMoney, toMinor } from "./format";

describe("formatMoney", () => {
  it("formats whole taka without decimals", () => {
    expect(formatMoney(145000)).toBe("৳1,450");
    expect(formatMoney(0)).toBe("৳0");
  });

  it("keeps paisa when present", () => {
    expect(formatMoney(145050)).toBe("৳1,450.50");
    expect(formatMoney(5)).toBe("৳0.05");
  });

  it("formats negative amounts (discount lines) with a minus sign", () => {
    expect(formatMoney(-15600)).toBe("−৳156");
  });

  it("uses thousands separators for large amounts", () => {
    expect(formatMoney(123456700)).toBe("৳1,234,567");
  });

  it("supports other currencies", () => {
    expect(formatMoney(1999, "USD")).toBe("$19.99");
    expect(formatMoney(1000, "JPY")).toBe("JPY 10");
  });

  it("rejects non-integer minor units", () => {
    expect(() => formatMoney(10.5)).toThrow(RangeError);
  });
});

describe("toMinor", () => {
  it("converts taka to paisa", () => {
    expect(toMinor(1450)).toBe(145000);
    expect(toMinor(520.5)).toBe(52050);
  });

  it("rounds floating point noise correctly", () => {
    expect(toMinor(0.1 + 0.2)).toBe(30);
    expect(toMinor(1.005)).toBe(101);
  });

  it("never returns negative zero", () => {
    expect(Object.is(toMinor(-0), 0)).toBe(true);
  });
});
