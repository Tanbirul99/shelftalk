import { describe, expect, it } from "vitest";
import {
  DISTRICTS,
  DIVISIONS,
  districtsByDivision,
  findDistrict,
  findDistrictInText,
  getDistrict,
  isDistrictCode,
  normalizePlace,
} from "./index";

describe("district data", () => {
  it("has all 64 districts across 8 divisions", () => {
    expect(DISTRICTS).toHaveLength(64);
    expect(DIVISIONS).toHaveLength(8);
    const counts = Object.fromEntries(
      districtsByDivision().map((g) => [g.division.code, g.districts.length]),
    );
    expect(counts).toEqual({
      dhaka: 13,
      chattogram: 11,
      rajshahi: 8,
      khulna: 10,
      barishal: 6,
      sylhet: 4,
      rangpur: 8,
      mymensingh: 4,
    });
  });

  it("has unique codes, and no spelling points to two different districts", () => {
    expect(new Set(DISTRICTS.map((d) => d.code)).size).toBe(64);
    const owner = new Map<string, string>();
    for (const d of DISTRICTS) {
      for (const key of [d.en, d.bn, ...d.aliases].map(normalizePlace)) {
        expect(owner.get(key) ?? d.code, `"${key}" is used by two districts`).toBe(d.code);
        owner.set(key, d.code);
      }
    }
  });

  it("every district can be found by its own English and Bangla name", () => {
    for (const d of DISTRICTS) {
      expect(findDistrict(d.en)?.code).toBe(d.code);
      expect(findDistrict(d.bn)?.code).toBe(d.code);
    }
  });
});

describe("findDistrict", () => {
  it.each([
    ["Comilla", "cumilla"],
    ["Bogra", "bogura"],
    ["Jessore", "jashore"],
    ["Barisal", "barishal"],
    ["Cox's Bazar", "coxs-bazar"],
    ["coxs bazar", "coxs-bazar"],
    ["Chapai Nawabganj", "chapai-nawabganj"],
    ["  DHAKA  ", "dhaka"],
    ["Sylhet zila", "sylhet"],
    ["কুমিল্লা জেলা", "cumilla"],
  ])("%s → %s", (input, code) => {
    expect(findDistrict(input)?.code).toBe(code);
  });

  it("returns null for unknown or empty input", () => {
    expect(findDistrict("Kolkata")).toBeNull();
    expect(findDistrict("   ")).toBeNull();
  });
});

describe("findDistrictInText", () => {
  it("finds a district in a Banglish sentence", () => {
    expect(findDistrictInText("bhai rajshahi te delivery hobe?")?.code).toBe("rajshahi");
  });

  it("prefers the longest match", () => {
    expect(findDistrictInText("send to chapai nawabganj")?.code).toBe("chapai-nawabganj");
  });

  it("returns null when nothing matches", () => {
    expect(findDistrictInText("how much is honey?")).toBeNull();
    expect(findDistrictInText("")).toBeNull();
  });
});

describe("code helpers", () => {
  it("looks up by code", () => {
    expect(getDistrict("sylhet")?.bn).toBe("সিলেট");
    expect(getDistrict("nope")).toBeNull();
    expect(isDistrictCode("dhaka")).toBe(true);
    expect(isDistrictCode("Dhaka")).toBe(false);
  });
});
