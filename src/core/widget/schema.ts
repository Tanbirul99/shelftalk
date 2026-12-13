import { z } from "zod";
import { STORE_LANGUAGES, type StoreLanguage } from "@/core/store/schema";
import { MAX_DOMAINS, toOrigin } from "./domains";

export const DEFAULT_COLOR = "#047857";
export const DEFAULT_WELCOME = {
  en: "Hi! Ask me about products, prices, offers or delivery.",
  bn: "হ্যালো! পণ্য, দাম, অফার বা ডেলিভারি নিয়ে জিজ্ঞেস করুন।",
};
export const MAX_SUGGESTIONS = 4;

const color = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^#[0-9a-f]{6}$/, "Enter a colour like #047857");
const botName = z.string().trim().min(2, "At least 2 characters").max(60, "At most 60 characters");
const welcome = z
  .string()
  .trim()
  .min(1, "Write a short welcome")
  .max(200, "At most 200 characters");
const position = z.enum(["left", "right"]);
const suggestions = z
  .array(z.string().trim().max(60, "At most 60 characters"))
  .max(MAX_SUGGESTIONS, `At most ${MAX_SUGGESTIONS} suggestions`)
  .transform((list) => [...new Set(list.filter(Boolean))]);

export const widgetSettingsSchema = z.object({
  color,
  botName,
  position,
  welcome: z.object({ en: welcome, bn: welcome }),
  suggestions,
});
export type WidgetSettings = z.output<typeof widgetSettingsSchema>;

export const allowedDomainsSchema = z
  .array(z.string())
  .transform((list) => list.map((d) => d.trim()).filter(Boolean))
  .superRefine((list, ctx) => {
    if (list.length > MAX_DOMAINS) {
      ctx.addIssue({ code: "custom", message: `At most ${MAX_DOMAINS} websites` });
    }
    list.forEach((d, i) => {
      if (!toOrigin(d)) {
        ctx.addIssue({
          code: "custom",
          path: [i],
          message: `“${d}” is not a website address. Use something like https://your-shop.com`,
        });
      }
    });
  })
  .transform((list) => [...new Set(list.map((d) => toOrigin(d) ?? d))]);

export const widgetFormSchema = z.object({
  settings: widgetSettingsSchema,
  allowedDomains: allowedDomainsSchema,
});
export type WidgetForm = z.input<typeof widgetFormSchema>;

/** Saved JSON → settings. Anything missing or broken falls back to its default. */
export function readWidgetSettings(saved: unknown, storeName: string): WidgetSettings {
  return z
    .object({
      color: color.catch(DEFAULT_COLOR),
      botName: botName.catch(`${storeName} Assistant`.slice(0, 60)),
      position: position.catch("right"),
      welcome: z
        .object({
          en: welcome.catch(DEFAULT_WELCOME.en),
          bn: welcome.catch(DEFAULT_WELCOME.bn),
        })
        .catch(DEFAULT_WELCOME),
      suggestions: suggestions.catch([]),
    })
    .parse(saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {});
}

/** What the browser gets about a store: nothing internal. */
export type WidgetConfig = WidgetSettings & {
  publicKey: string;
  storeName: string;
  language: StoreLanguage;
};

export const toLanguage = (value: string): StoreLanguage =>
  (STORE_LANGUAGES as readonly string[]).includes(value) ? (value as StoreLanguage) : "en";
