/** Labels on the cards, in the customer's language. Amounts and names come from the data. */
export type CardLanguage = "en" | "bn";

const en = {
  products: "Products",
  insteadOf: (name: string) => `Instead of ${name}`,
  stock: {
    IN_STOCK: "In stock",
    NOT_TRACKED: "Available",
    LOW_STOCK: "Low stock",
    OUT_OF_STOCK: "Out of stock",
  },
  left: (count: number) => `${count} left`,
  view: "View product",
  total: "Total",
  youSave: (amount: string) => `You save ${amount}`,
  freeDelivery: "Free delivery",
  days: (range: string) => `${range} days`,
  cod: "Cash on delivery",
  advance: "Advance payment",
  freeFrom: (amount: string) => `Free from ${amount}`,
  choose: "Choose an option",
  noPhone: "The store hasn't added a phone number yet.",
  call: "Call",
  source: "Source",
  faq: "FAQ",
  policy: "Policy",
};

const bn: typeof en = {
  products: "পণ্য",
  insteadOf: (name) => `${name} এর বদলে`,
  stock: {
    IN_STOCK: "স্টকে আছে",
    NOT_TRACKED: "পাওয়া যাচ্ছে",
    LOW_STOCK: "স্টক কম",
    OUT_OF_STOCK: "স্টক শেষ",
  },
  left: (count) => `${count}টি বাকি`,
  view: "পণ্যটি দেখুন",
  total: "মোট",
  youSave: (amount) => `আপনার সাশ্রয় ${amount}`,
  freeDelivery: "ফ্রি ডেলিভারি",
  days: (range) => `${range} দিন`,
  cod: "ক্যাশ অন ডেলিভারি",
  advance: "অগ্রিম পেমেন্ট",
  freeFrom: (amount) => `${amount} থেকে ফ্রি`,
  choose: "একটি বেছে নিন",
  noPhone: "দোকানটি এখনও ফোন নম্বর যোগ করেনি।",
  call: "কল করুন",
  source: "সূত্র",
  faq: "সাধারণ প্রশ্ন",
  policy: "নীতিমালা",
};

export const CARD_TEXT: Record<CardLanguage, typeof en> = { en, bn };
