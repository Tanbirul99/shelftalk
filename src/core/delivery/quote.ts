import { findDistrict, findDistrictInText, type District } from "@/core/districts";

export type ZoneRule = {
  id: string;
  name: string;
  districts: readonly string[];
  chargeMinor: number;
  freeAboveMinor: number | null;
  minDays: number;
  maxDays: number;
  cod: boolean;
  isDefault: boolean;
};

export type DeliveryQuote =
  | {
      ok: true;
      district: District;
      zone: { id: string; name: string };
      /** True when the district isn't listed and the default zone was used. */
      viaDefaultZone: boolean;
      baseChargeMinor: number;
      chargeMinor: number;
      free: boolean;
      /** Amount still needed for free delivery, when a threshold exists and isn't met. */
      freeDeliveryGapMinor: number | null;
      freeAboveMinor: number | null;
      minDays: number;
      maxDays: number;
      cod: boolean;
    }
  | { ok: false; reason: "UNKNOWN_DISTRICT"; input: string }
  | { ok: false; reason: "NOT_COVERED"; district: District };

/**
 * Delivery charge for a district.
 * - The zone that lists the district wins; otherwise the default zone; otherwise not covered.
 * - Free when a threshold is set and subtotal ≥ threshold (subtotal after discounts).
 */
export function quoteDelivery(params: {
  place: string | District;
  zones: readonly ZoneRule[];
  subtotalMinor?: number;
  /** Search free text ("send to ctg please") instead of an exact place name. */
  searchText?: boolean;
}): DeliveryQuote {
  const { place, zones, subtotalMinor, searchText = false } = params;

  const district =
    typeof place === "string"
      ? searchText
        ? findDistrictInText(place)
        : findDistrict(place)
      : place;
  if (!district) {
    return { ok: false, reason: "UNKNOWN_DISTRICT", input: typeof place === "string" ? place : "" };
  }

  const listed = zones.find((z) => z.districts.includes(district.code));
  const zone = listed ?? zones.find((z) => z.isDefault);
  if (!zone) {
    return { ok: false, reason: "NOT_COVERED", district };
  }

  const threshold = zone.freeAboveMinor;
  const qualifies = threshold !== null && subtotalMinor !== undefined && subtotalMinor >= threshold;
  const gap =
    threshold !== null && subtotalMinor !== undefined && !qualifies
      ? threshold - subtotalMinor
      : null;

  return {
    ok: true,
    district,
    zone: { id: zone.id, name: zone.name },
    viaDefaultZone: !listed,
    baseChargeMinor: zone.chargeMinor,
    chargeMinor: qualifies ? 0 : zone.chargeMinor,
    free: qualifies || zone.chargeMinor === 0,
    freeDeliveryGapMinor: gap,
    freeAboveMinor: threshold,
    minDays: zone.minDays,
    maxDays: zone.maxDays,
    cod: zone.cod,
  };
}

/** "1–2 days", "Same day", "3 days". */
export function formatDeliveryDays(minDays: number, maxDays: number): string {
  if (maxDays === 0) return "Same day";
  if (minDays === maxDays) return `${minDays} day${minDays === 1 ? "" : "s"}`;
  return `${minDays}–${maxDays} days`;
}

/** District codes listed in more than one zone (a store-level rule: one zone per district). */
export function findDuplicateDistricts(
  zones: readonly Pick<ZoneRule, "id" | "districts">[],
): string[] {
  const seen = new Map<string, string>();
  const dupes = new Set<string>();
  for (const zone of zones) {
    for (const code of zone.districts) {
      const owner = seen.get(code);
      if (owner && owner !== zone.id) dupes.add(code);
      seen.set(code, zone.id);
    }
  }
  return [...dupes];
}
