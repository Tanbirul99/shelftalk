import { BANGLADESH_PRESET, type ZoneData } from "@/core/delivery/schema";
import type { ZoneRule } from "@/core/delivery/quote";
import { getDistrict } from "@/core/districts";
import { db } from "@/server/db";
import { bumpContentVersion, NotFoundError, RuleError, type Tx } from "./tenant";

const zoneSelect = {
  id: true,
  name: true,
  districts: true,
  chargeMinor: true,
  freeAboveMinor: true,
  minDays: true,
  maxDays: true,
  cod: true,
  isDefault: true,
} as const;

export async function listZones(storeId: string): Promise<ZoneRule[]> {
  return db.deliveryZone.findMany({
    where: { storeId },
    orderBy: [{ isDefault: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
    select: zoneSelect,
  });
}

/** A district may belong to only one zone per store. */
async function checkDistrictsFree(
  tx: Tx,
  storeId: string,
  districts: string[],
  exceptZoneId?: string,
) {
  if (districts.length === 0) return;
  const clash = await tx.deliveryZone.findFirst({
    where: {
      storeId,
      districts: { hasSome: districts },
      ...(exceptZoneId ? { id: { not: exceptZoneId } } : {}),
    },
    select: { name: true, districts: true },
  });
  if (clash) {
    const taken = districts
      .filter((d) => clash.districts.includes(d))
      .map((d) => getDistrict(d)?.en ?? d);
    throw new RuleError(`${taken.join(", ")} already in "${clash.name}"`, "districts");
  }
}

function zoneFields(data: ZoneData) {
  return {
    name: data.name,
    districts: data.districts,
    chargeMinor: data.chargeMinor,
    freeAboveMinor: data.freeAboveMinor,
    minDays: data.minDays,
    maxDays: data.maxDays,
    cod: data.cod,
    isDefault: data.isDefault,
  };
}

export async function createZone(storeId: string, data: ZoneData) {
  return db.$transaction(async (tx) => {
    await checkDistrictsFree(tx, storeId, data.districts);
    if (data.isDefault)
      await tx.deliveryZone.updateMany({ where: { storeId }, data: { isDefault: false } });
    const count = await tx.deliveryZone.count({ where: { storeId } });
    const zone = await tx.deliveryZone.create({
      data: { storeId, ...zoneFields(data), sortOrder: count },
      select: { id: true },
    });
    await bumpContentVersion(tx, storeId);
    return zone;
  });
}

export async function updateZone(storeId: string, id: string, data: ZoneData) {
  await db.$transaction(async (tx) => {
    const existing = await tx.deliveryZone.findFirst({
      where: { id, storeId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundError("Delivery zone");
    await checkDistrictsFree(tx, storeId, data.districts, id);
    if (data.isDefault) {
      await tx.deliveryZone.updateMany({
        where: { storeId, id: { not: id } },
        data: { isDefault: false },
      });
    }
    await tx.deliveryZone.update({ where: { id }, data: zoneFields(data) });
    await bumpContentVersion(tx, storeId);
  });
}

export async function deleteZone(storeId: string, id: string) {
  await db.$transaction(async (tx) => {
    const { count } = await tx.deliveryZone.deleteMany({ where: { id, storeId } });
    if (count === 0) throw new NotFoundError("Delivery zone");
    await bumpContentVersion(tx, storeId);
  });
}

/** Adds the common Bangladesh zones. Only allowed when the store has no zones yet. */
export async function applyBangladeshPreset(storeId: string) {
  await db.$transaction(async (tx) => {
    const existing = await tx.deliveryZone.count({ where: { storeId } });
    if (existing > 0)
      throw new RuleError("The preset can only be added when you have no zones yet");
    await tx.deliveryZone.createMany({
      data: BANGLADESH_PRESET.map((zone, index) => ({
        storeId,
        ...zoneFields(zone),
        sortOrder: index,
      })),
    });
    await bumpContentVersion(tx, storeId);
  });
}
