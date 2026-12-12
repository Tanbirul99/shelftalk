import { z } from "zod";
import { isDistrictCode } from "@/core/districts";

const money = z.number().int().min(0, "Can't be negative").max(100_000_00);

export const zoneSchema = z
  .object({
    name: z.string().trim().min(2, "At least 2 characters").max(60),
    districts: z
      .array(z.string().refine(isDistrictCode, "Unknown district"))
      .max(64)
      .transform((codes) => [...new Set(codes)]),
    chargeMinor: money,
    freeAboveMinor: z.number().int().min(0).max(100_000_000_00).nullable(),
    minDays: z.number().int().min(0).max(30),
    maxDays: z.number().int().min(0).max(30),
    cod: z.boolean(),
    isDefault: z.boolean(),
  })
  .refine((z) => z.minDays <= z.maxDays, {
    message: "Must be at least the minimum",
    path: ["maxDays"],
  })
  .refine((z) => z.isDefault || z.districts.length > 0, {
    message: "Pick at least one district (or make this the default zone)",
    path: ["districts"],
  });

export type ZoneInput = z.input<typeof zoneSchema>;
export type ZoneData = z.output<typeof zoneSchema>;

/** Common Bangladesh setup, as amounts in paisa. Used by the "Bangladesh preset" button and the seed. */
export const BANGLADESH_PRESET: ZoneData[] = [
  {
    name: "Inside Dhaka",
    districts: ["dhaka"],
    chargeMinor: 7000,
    freeAboveMinor: 300000,
    minDays: 1,
    maxDays: 2,
    cod: true,
    isDefault: false,
  },
  {
    name: "Dhaka Suburbs",
    districts: ["gazipur", "narayanganj", "munshiganj", "manikganj", "narsingdi"],
    chargeMinor: 10000,
    freeAboveMinor: null,
    minDays: 2,
    maxDays: 3,
    cod: true,
    isDefault: false,
  },
  {
    name: "Outside Dhaka",
    districts: [],
    chargeMinor: 13000,
    freeAboveMinor: 500000,
    minDays: 2,
    maxDays: 5,
    cod: true,
    isDefault: true,
  },
];
