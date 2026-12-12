import { z } from "zod";

export const STORE_LANGUAGES = ["en", "bn"] as const;
export type StoreLanguage = (typeof STORE_LANGUAGES)[number];

/** Loose phone check: optional +, digits, spaces and dashes, 7–20 chars. Normalised to digits/+ only. */
const phone = z
  .string()
  .trim()
  .max(20, "Phone number is too long")
  .refine((v) => v === "" || /^\+?[0-9][0-9 -]{5,18}[0-9]$/.test(v), "Enter a valid phone number")
  .transform((v) => (v === "" ? null : v.replace(/[ -]/g, "")));

export const createStoreSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Store name must be at least 2 characters")
    .max(80, "Store name must be at most 80 characters"),
  phone,
  whatsapp: phone,
  defaultLanguage: z.enum(STORE_LANGUAGES, { message: "Choose English or Bangla" }),
});

export type CreateStoreInput = z.input<typeof createStoreSchema>;
export type CreateStoreData = z.output<typeof createStoreSchema>;
