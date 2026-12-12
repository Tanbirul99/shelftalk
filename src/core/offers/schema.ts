import { z } from "zod";

export const OFFER_TYPES = ["PERCENT", "BULK_TIER", "BUNDLE"] as const;
export const OFFER_SCOPES = ["ALL", "CATEGORY", "PRODUCT", "VARIANT"] as const;

const bps = z.number().int().min(1, "At least 0.01%").max(9000, "At most 90%");
const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .nullable();

export const offerTargetSchema = z
  .object({
    scope: z.enum(OFFER_SCOPES),
    targetId: z.string().min(1).max(40).nullable(),
    quantity: z.number().int().min(1).max(100),
  })
  .refine((t) => (t.scope === "ALL") === (t.targetId === null), {
    message: "Pick what this applies to",
    path: ["targetId"],
  });

export const offerSchema = z
  .object({
    name: z.string().trim().min(2, "At least 2 characters").max(80),
    type: z.enum(OFFER_TYPES),
    percentBps: bps.nullable(),
    tiers: z
      .array(
        z.object({
          minQty: z.number().int().min(2, "Tiers start at 2+").max(1000),
          percentBps: bps,
        }),
      )
      .max(5, "At most 5 tiers"),
    bundlePriceMinor: z.number().int().min(0).max(100_000_000_00).nullable(),
    conditions: z
      .string()
      .trim()
      .max(300)
      .transform((v) => (v === "" ? null : v))
      .nullable(),
    /** Calendar days in Asia/Dhaka; the end day is inclusive. */
    startsOn: dateString,
    endsOn: dateString,
    isActive: z.boolean(),
    targets: z.array(offerTargetSchema).min(1, "Choose what the offer applies to").max(20),
  })
  .superRefine((o, ctx) => {
    if (o.type === "PERCENT" && o.percentBps === null) {
      ctx.addIssue({ code: "custom", path: ["percentBps"], message: "Enter the discount" });
    }
    if (o.type === "BULK_TIER") {
      if (o.tiers.length === 0)
        ctx.addIssue({ code: "custom", path: ["tiers"], message: "Add at least one tier" });
      for (let i = 1; i < o.tiers.length; i++) {
        const prev = o.tiers[i - 1]!;
        const cur = o.tiers[i]!;
        if (cur.minQty <= prev.minQty || cur.percentBps <= prev.percentBps) {
          ctx.addIssue({
            code: "custom",
            path: ["tiers", i],
            message: "Each tier needs a higher quantity and a bigger discount than the one before",
          });
        }
      }
    }
    if (o.type === "BUNDLE") {
      if (o.bundlePriceMinor === null) {
        ctx.addIssue({
          code: "custom",
          path: ["bundlePriceMinor"],
          message: "Enter the bundle price",
        });
      }
      if (o.targets.length < 2 || o.targets.some((t) => t.scope !== "VARIANT")) {
        ctx.addIssue({
          code: "custom",
          path: ["targets"],
          message: "A bundle needs at least 2 specific product sizes",
        });
      }
      const ids = o.targets.map((t) => t.targetId);
      if (new Set(ids).size !== ids.length) {
        ctx.addIssue({
          code: "custom",
          path: ["targets"],
          message: "Each size can appear once; use the quantity instead",
        });
      }
    }
    if (o.startsOn && o.endsOn && o.endsOn < o.startsOn) {
      ctx.addIssue({
        code: "custom",
        path: ["endsOn"],
        message: "End date is before the start date",
      });
    }
  });

export type OfferInput = z.input<typeof offerSchema>;
export type OfferData = z.output<typeof offerSchema>;

export type OfferStatus = "ACTIVE" | "SCHEDULED" | "EXPIRED" | "OFF";

export function offerStatus(
  o: { isActive: boolean; startsAt: Date | null; endsAt: Date | null },
  now: Date,
): OfferStatus {
  if (!o.isActive) return "OFF";
  if (o.endsAt && now >= o.endsAt) return "EXPIRED";
  if (o.startsAt && now < o.startsAt) return "SCHEDULED";
  return "ACTIVE";
}
