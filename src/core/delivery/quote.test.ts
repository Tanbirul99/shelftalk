import { describe, expect, it } from "vitest";
import { findDuplicateDistricts, formatDeliveryDays, quoteDelivery, type ZoneRule } from "./quote";

const insideDhaka: ZoneRule = {
  id: "z-dhaka",
  name: "Inside Dhaka",
  districts: ["dhaka"],
  chargeMinor: 7000,
  freeAboveMinor: 300000,
  minDays: 1,
  maxDays: 2,
  cod: true,
  isDefault: false,
};
const suburbs: ZoneRule = {
  id: "z-sub",
  name: "Dhaka Suburbs",
  districts: ["gazipur", "narayanganj", "savar-not-a-district"],
  chargeMinor: 10000,
  freeAboveMinor: null,
  minDays: 2,
  maxDays: 3,
  cod: true,
  isDefault: false,
};
const outside: ZoneRule = {
  id: "z-out",
  name: "Outside Dhaka",
  districts: [],
  chargeMinor: 13000,
  freeAboveMinor: 500000,
  minDays: 3,
  maxDays: 5,
  cod: false,
  isDefault: true,
};
const zones = [insideDhaka, suburbs, outside];

describe("quoteDelivery", () => {
  it("uses the zone that lists the district", () => {
    const quote = quoteDelivery({ place: "Gazipur", zones });
    expect(quote).toMatchObject({
      ok: true,
      zone: { name: "Dhaka Suburbs" },
      chargeMinor: 10000,
      viaDefaultZone: false,
    });
  });

  it("falls back to the default zone for unlisted districts", () => {
    const quote = quoteDelivery({ place: "Rangpur", zones });
    expect(quote).toMatchObject({
      ok: true,
      zone: { name: "Outside Dhaka" },
      chargeMinor: 13000,
      viaDefaultZone: true,
      cod: false,
    });
  });

  it.each([["Chittagong"], ["Chattogram"], ["চট্টগ্রাম"], ["CTG"], ["chottogram district"]])(
    "recognises %s as Chattogram",
    (input) => {
      const quote = quoteDelivery({ place: input, zones });
      expect(quote.ok && quote.district.code).toBe("chattogram");
    },
  );

  it("recognises Bangla names and spelling variants", () => {
    const dhaka = quoteDelivery({ place: "ঢাকা", zones });
    expect(dhaka.ok && dhaka.zone.name).toBe("Inside Dhaka");
    const narayanganj = quoteDelivery({ place: "narayangonj", zones });
    expect(narayanganj.ok && narayanganj.zone.name).toBe("Dhaka Suburbs");
  });

  it("gives free delivery at or above the threshold", () => {
    const below = quoteDelivery({ place: "Dhaka", zones, subtotalMinor: 299999 });
    expect(below).toMatchObject({
      ok: true,
      chargeMinor: 7000,
      free: false,
      freeDeliveryGapMinor: 1,
    });
    const at = quoteDelivery({ place: "Dhaka", zones, subtotalMinor: 300000 });
    expect(at).toMatchObject({
      ok: true,
      chargeMinor: 0,
      free: true,
      freeDeliveryGapMinor: null,
      baseChargeMinor: 7000,
    });
  });

  it("has no free-delivery gap when the zone has no threshold or no subtotal is given", () => {
    expect(quoteDelivery({ place: "Gazipur", zones, subtotalMinor: 999999 })).toMatchObject({
      chargeMinor: 10000,
      freeDeliveryGapMinor: null,
    });
    expect(quoteDelivery({ place: "Dhaka", zones })).toMatchObject({
      chargeMinor: 7000,
      freeDeliveryGapMinor: null,
    });
  });

  it("marks zero-charge zones as free", () => {
    const freeZone = { ...insideDhaka, chargeMinor: 0, freeAboveMinor: null };
    expect(quoteDelivery({ place: "Dhaka", zones: [freeZone] })).toMatchObject({
      ok: true,
      free: true,
      chargeMinor: 0,
    });
  });

  it("reports unknown places", () => {
    expect(quoteDelivery({ place: "Atlantis", zones })).toEqual({
      ok: false,
      reason: "UNKNOWN_DISTRICT",
      input: "Atlantis",
    });
  });

  it("reports districts no zone covers when there is no default zone", () => {
    const quote = quoteDelivery({ place: "Sylhet", zones: [insideDhaka] });
    expect(quote).toMatchObject({ ok: false, reason: "NOT_COVERED", district: { code: "sylhet" } });
  });

  it("finds the district inside a sentence when asked to search", () => {
    const quote = quoteDelivery({
      place: "Rangpur e delivery charge koto?",
      zones,
      searchText: true,
    });
    expect(quote.ok && quote.district.code).toBe("rangpur");
  });
});

describe("formatDeliveryDays", () => {
  it("formats ranges", () => {
    expect(formatDeliveryDays(0, 0)).toBe("Same day");
    expect(formatDeliveryDays(1, 1)).toBe("1 day");
    expect(formatDeliveryDays(3, 3)).toBe("3 days");
    expect(formatDeliveryDays(1, 2)).toBe("1–2 days");
  });
});

describe("findDuplicateDistricts", () => {
  it("finds districts listed in two zones", () => {
    expect(
      findDuplicateDistricts([
        { id: "a", districts: ["dhaka", "gazipur"] },
        { id: "b", districts: ["gazipur"] },
      ]),
    ).toEqual(["gazipur"]);
    expect(findDuplicateDistricts(zones)).toEqual([]);
  });
});
