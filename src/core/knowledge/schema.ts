import { z } from "zod";

export const POLICY_TYPES = [
  "RETURN",
  "DELIVERY",
  "PAYMENT",
  "HOW_TO_ORDER",
  "ORDER_TRACKING",
  "ABOUT",
] as const;
export type PolicyType = (typeof POLICY_TYPES)[number];

export const POLICY_LABELS: Record<PolicyType, string> = {
  RETURN: "Returns & refunds",
  DELIVERY: "Delivery",
  PAYMENT: "Payment",
  HOW_TO_ORDER: "How to order",
  ORDER_TRACKING: "Order tracking",
  ABOUT: "About the store",
};

export const faqSchema = z.object({
  title: z.string().trim().min(5, "Write the question (at least 5 characters)").max(200),
  content: z.string().trim().min(2, "Write the answer").max(2000, "At most 2,000 characters"),
  altQuestions: z
    .array(z.string().trim().max(200))
    .transform((list) => [...new Set(list.filter(Boolean))])
    .refine((list) => list.length <= 10, "At most 10 alternative phrasings"),
  published: z.boolean(),
});

export const policySchema = z.object({
  policyType: z.enum(POLICY_TYPES),
  title: z.string().trim().min(2).max(200),
  content: z
    .string()
    .trim()
    .min(20, "Write at least a couple of sentences")
    .max(10000, "At most 10,000 characters"),
  published: z.boolean(),
});

export type FaqInput = z.input<typeof faqSchema>;
export type FaqData = z.output<typeof faqSchema>;
export type PolicyInput = z.input<typeof policySchema>;
export type PolicyData = z.output<typeof policySchema>;
