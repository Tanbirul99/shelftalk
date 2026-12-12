import { DISTRICTS, DIVISIONS, type District, type DivisionCode } from "./data";

export { DISTRICTS, DIVISIONS, type District, type DivisionCode };

/**
 * Normalise a place name for matching: lowercase, drop accents, punctuation and spaces,
 * and unify common Banglish spelling swaps (gonj→ganj, "district"/"zila" suffixes).
 */
export function normalizePlace(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // Latin accents (Bangla combining marks are kept)
    .toLowerCase()
    .replace(/\b(district|zila|zilla|jela|jila)\b/g, "")
    .replace(/(জেলা|জিলা)/g, "")
    .replace(/gonj/g, "ganj")
    .replace(/[\s'’.,\-_/()]+/g, "")
    .normalize("NFC");
}

const INDEX: ReadonlyMap<string, District> = (() => {
  const map = new Map<string, District>();
  for (const d of DISTRICTS) {
    for (const name of [d.code, d.en, d.bn, ...d.aliases]) {
      map.set(normalizePlace(name), d);
    }
  }
  return map;
})();

const BY_CODE: ReadonlyMap<string, District> = new Map(DISTRICTS.map((d) => [d.code, d]));

/** Exact lookup by English, Bangla or alternative spelling. Returns null when unknown. */
export function findDistrict(input: string): District | null {
  const key = normalizePlace(input);
  if (!key) return null;
  return INDEX.get(key) ?? null;
}

/**
 * Find a district mentioned anywhere in free text, e.g. "delivery charge to Rangpur?".
 * Longest match wins, so "Chapai Nawabganj" beats "Nawabganj".
 */
export function findDistrictInText(text: string): District | null {
  const haystack = normalizePlace(text);
  if (!haystack) return null;
  let best: { district: District; length: number } | null = null;
  for (const [key, district] of INDEX) {
    if (key.length >= 3 && haystack.includes(key) && (!best || key.length > best.length)) {
      best = { district, length: key.length };
    }
  }
  return best?.district ?? null;
}

export function getDistrict(code: string): District | null {
  return BY_CODE.get(code) ?? null;
}

export function isDistrictCode(code: string): boolean {
  return BY_CODE.has(code);
}

export function districtsByDivision(): {
  division: (typeof DIVISIONS)[number];
  districts: District[];
}[] {
  return DIVISIONS.map((division) => ({
    division,
    districts: DISTRICTS.filter((d) => d.division === division.code),
  }));
}
