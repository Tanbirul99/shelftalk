/**
 * Reply text in English and Bangla. Every number comes from the engine's facts:
 * templates only arrange them. Prices keep the ৳ sign and Latin digits in both languages,
 * which is how Bangladeshi shops write them.
 */
import { formatMoney } from "@/core/money/format";
import type { Language } from "@/core/engine/types";

export type VariantLine = {
  name: string;
  priceMinor: number;
  inStock: boolean;
  low: boolean;
  qty: number | null;
};

export type Templates = {
  greeting(store: string): string;
  thanks(): string;
  productLine(product: string, variants: VariantLine[]): string;
  haveProducts(count: number): string;
  haveOne(product: string): string;
  categoryList(category: string, count: number): string;
  variantInStock(product: string, variant: string, priceMinor: number, low: number | null): string;
  variantOutOfStock(product: string, variant: string): string;
  productOutOfStock(product: string): string;
  otherSizes(list: VariantLine[]): string;
  sizes(list: VariantLine[]): string;
  alternatives(names: string[]): string;
  sizeNotOffered(product: string, size: string, list: VariantLine[]): string;
  sizeAcross(size: string): string;
  sizeMissingFor(names: string[], size: string): string;
  offerNote(labels: string[]): string;
  quoteLine(qty: number, label: string, unitMinor: number, amountMinor: number): string;
  discountLine(label: string, amountMinor: number): string;
  bundleLine(label: string, sets: number, amountMinor: number): string;
  total(totalMinor: number, savedMinor: number): string;
  tip(minQty: number, percent: string, offer: string): string;
  stockLimited(available: number): string;
  askSize(product: string, sizes: string[]): string;
  askProduct(): string;
  suggest(names: string[]): string;
  notFound(query: string): string;
  weSell(categories: string[]): string;
  delivery(p: {
    district: string;
    zone: string;
    chargeMinor: number;
    free: boolean;
    days: string;
    cod: boolean;
    freeAboveMinor: number | null;
    gapMinor: number | null;
  }): string;
  deliveryNotCovered(district: string): string;
  askDistrict(): string;
  unknownDistrict(): string;
  offers(lines: string[]): string;
  offersFor(product: string, lines: string[]): string;
  noOffers(): string;
  noOffersFor(product: string): string;
  recommend(budgetMinor: number | null, lines: string[]): string;
  recommendNone(budgetMinor: number | null): string;
  policy(title: string, summary: string): string;
  policyMissing(): string;
  productInfo(
    product: string,
    parts: { description: string | null; shelfLife: string | null; ingredients: string | null },
  ): string;
  orderHelp(): string;
  complaint(): string;
  human(): string;
  refusal(lines: string[]): string;
  outOfScope(store: string): string;
  fallback(): string;
  offerHuman(): string;
  days(min: number, max: number): string;
};

const m = formatMoney;

function list(items: VariantLine[], lang: Language): string {
  return items
    .map((v) => {
      const stock = !v.inStock
        ? lang === "bn"
          ? " (স্টকে নেই)"
          : " (out of stock)"
        : v.low && v.qty !== null
          ? lang === "bn"
            ? ` (মাত্র ${v.qty}টি আছে)`
            : ` (only ${v.qty} left)`
          : "";
      return `${v.name} ${m(v.priceMinor)}${stock}`;
    })
    .join(" · ");
}

const en: Templates = {
  greeting: (store) =>
    `Hi! I'm the ${store} assistant. Ask me about products, prices, offers or delivery charges.`,
  thanks: () => "You're welcome! Anything else I can help with?",
  productLine: (product, variants) => `• ${product}: ${list(variants, "en")}`,
  haveProducts: (count) => `Yes, we have ${count} options:`,
  haveOne: (product) => `Yes, we have ${product}:`,
  categoryList: (category, count) =>
    `Here ${count === 1 ? "is" : "are"} our ${category} (${count}):`,
  variantInStock: (product, variant, price, low) =>
    `Yes, ${product} ${variant} is in stock: ${m(price)}.${low !== null ? ` Only ${low} left.` : ""}`,
  variantOutOfStock: (product, variant) =>
    `Sorry, ${product} ${variant} is out of stock right now.`,
  productOutOfStock: (product) => `Sorry, ${product} is out of stock right now.`,
  otherSizes: (items) => `Available sizes: ${list(items, "en")}.`,
  sizes: (items) => `${list(items, "en")}.`,
  alternatives: (names) => `You could try: ${names.join(", ")}.`,
  sizeNotOffered: (product, size, items) =>
    `We don't have ${product} in ${size}. Sizes: ${list(items, "en")}.`,
  sizeAcross: (size) => `Here are the ${size} options:`,
  sizeMissingFor: (names, size) =>
    `${names.join(", ")} ${names.length === 1 ? "doesn't" : "don't"} come in ${size}.`,
  offerNote: (labels) => `Offer: ${labels.join("; ")}.`,
  quoteLine: (qty, label, unit, amount) => `${qty} × ${label} (${m(unit)} each) = ${m(amount)}`,
  discountLine: (label, amount) => `${label}: −${m(amount)}`,
  bundleLine: (label, sets, amount) => `${label}${sets > 1 ? ` × ${sets}` : ""}: ${m(amount)}`,
  total: (total, saved) => `Total: ${m(total)}${saved > 0 ? ` (you save ${m(saved)})` : ""}`,
  tip: (minQty, percent, offer) => `Tip: buy ${minQty} or more to get ${percent}% off (${offer}).`,
  stockLimited: (available) => `Note: only ${available} in stock right now.`,
  askSize: (product, sizes) => `Which size of ${product}? We have ${sizes.join(", ")}.`,
  askProduct: () => "Which one do you mean?",
  suggest: (names) => `I couldn't find that exactly. Did you mean ${names.join(" or ")}?`,
  notFound: (query) => `Sorry, we don't have “${query}”.`,
  weSell: (categories) => `We sell: ${categories.join(", ")}.`,
  delivery: (p) =>
    [
      `Delivery to ${p.district} (${p.zone}): ${p.free ? "free" : m(p.chargeMinor)}, ${p.days}.`,
      p.cod ? "Cash on delivery available." : "Advance payment needed.",
      p.free
        ? "Your order qualifies for free delivery."
        : p.freeAboveMinor !== null
          ? `Free delivery on orders from ${m(p.freeAboveMinor)}${p.gapMinor !== null ? ` (${m(p.gapMinor)} more)` : ""}.`
          : "",
    ]
      .filter(Boolean)
      .join(" "),
  deliveryNotCovered: (district) => `Sorry, we don't deliver to ${district} yet.`,
  askDistrict: () => "Which district should we deliver to?",
  unknownDistrict: () => "I didn't recognise that district. Which district should we deliver to?",
  offers: (lines) => `Current offers:\n${lines.map((l) => `• ${l}`).join("\n")}`,
  offersFor: (product, lines) => `Offers on ${product}:\n${lines.map((l) => `• ${l}`).join("\n")}`,
  noOffers: () => "There are no offers running right now.",
  noOffersFor: (product) => `There's no offer on ${product} right now.`,
  recommend: (budget, lines) =>
    `${budget !== null ? `Good picks under ${m(budget)}` : "Some good picks"}:\n${lines.map((l) => `• ${l}`).join("\n")}`,
  recommendNone: (budget) =>
    budget !== null
      ? `Sorry, I couldn't find an in-stock product under ${m(budget)}.`
      : "Sorry, I couldn't find a matching product in stock.",
  policy: (title, summary) => `${title}:\n${summary}`,
  policyMissing: () => "I don't have that information yet. Please contact the store:",
  productInfo: (product, p) =>
    [
      `${product}:`,
      p.description,
      p.ingredients ? `Ingredients: ${p.ingredients}` : null,
      p.shelfLife ? `Shelf life: ${p.shelfLife}` : null,
    ]
      .filter(Boolean)
      .join("\n"),
  orderHelp: () =>
    "I can't see order details here. Please contact the store with your order number and they'll help you right away:",
  complaint: () =>
    "I'm really sorry about this. I've flagged your conversation for the store team. Please contact them directly so they can sort it out quickly:",
  human: () => "You can reach the store team here:",
  refusal: (lines) =>
    lines.length > 0
      ? `Sorry, I can't change prices or create discounts. These are the offers we have right now:\n${lines.map((l) => `• ${l}`).join("\n")}`
      : "Sorry, I can't change prices or create discounts, and there are no offers running right now.",
  outOfScope: (store) => `I can only help with ${store}'s products, prices, offers and delivery.`,
  fallback: () =>
    "Sorry, I didn't catch that. You can ask me about products, prices, offers or delivery charges.",
  offerHuman: () => "Would you like to talk to the store team?",
  days: (min, max) => (min === max ? `${min} day${min === 1 ? "" : "s"}` : `${min}–${max} days`),
};

const bn: Templates = {
  greeting: (store) =>
    `আসসালামু আলাইকুম! আমি ${store}-এর সহকারী। পণ্য, দাম, অফার বা ডেলিভারি চার্জ নিয়ে জিজ্ঞেস করুন।`,
  thanks: () => "আপনাকেও ধন্যবাদ! আর কিছু জানতে চান?",
  productLine: (product, variants) => `• ${product}: ${list(variants, "bn")}`,
  haveProducts: (count) => `জি, আমাদের ${count}টি অপশন আছে:`,
  haveOne: (product) => `জি, ${product} আছে:`,
  categoryList: (category, count) => `আমাদের ${category} (${count}টি):`,
  variantInStock: (product, variant, price, low) =>
    `জি, ${product} ${variant} স্টকে আছে: ${m(price)}।${low !== null ? ` মাত্র ${low}টি বাকি।` : ""}`,
  variantOutOfStock: (product, variant) => `দুঃখিত, ${product} ${variant} এখন স্টকে নেই।`,
  productOutOfStock: (product) => `দুঃখিত, ${product} এখন স্টকে নেই।`,
  otherSizes: (items) => `যে সাইজগুলো আছে: ${list(items, "bn")}।`,
  sizes: (items) => `${list(items, "bn")}।`,
  alternatives: (names) => `এগুলো দেখতে পারেন: ${names.join(", ")}।`,
  sizeNotOffered: (product, size, items) => `${product} ${size}-এ নেই। সাইজ: ${list(items, "bn")}।`,
  sizeAcross: (size) => `${size}-এর অপশনগুলো:`,
  sizeMissingFor: (names, size) => `${names.join(", ")} ${size}-এ পাওয়া যায় না।`,
  offerNote: (labels) => `অফার: ${labels.join("; ")}।`,
  quoteLine: (qty, label, unit, amount) => `${qty} × ${label} (প্রতিটি ${m(unit)}) = ${m(amount)}`,
  discountLine: (label, amount) => `${label}: −${m(amount)}`,
  bundleLine: (label, sets, amount) => `${label}${sets > 1 ? ` × ${sets}` : ""}: ${m(amount)}`,
  total: (total, saved) => `মোট: ${m(total)}${saved > 0 ? ` (আপনার সাশ্রয় ${m(saved)})` : ""}`,
  tip: (minQty, percent, offer) => `টিপস: ${minQty}টি বা বেশি নিলে ${percent}% ছাড় (${offer})।`,
  stockLimited: (available) => `নোট: এখন মাত্র ${available}টি স্টকে আছে।`,
  askSize: (product, sizes) => `${product}-এর কোন সাইজ? আছে: ${sizes.join(", ")}।`,
  askProduct: () => "কোনটির কথা বলছেন?",
  suggest: (names) => `ঠিক এটা পাইনি। আপনি কি ${names.join(" বা ")} বোঝাচ্ছেন?`,
  notFound: (query) => `দুঃখিত, “${query}” আমাদের কাছে নেই।`,
  weSell: (categories) => `আমরা বিক্রি করি: ${categories.join(", ")}।`,
  delivery: (p) =>
    [
      `${p.district}-এ ডেলিভারি (${p.zone}): ${p.free ? "ফ্রি" : m(p.chargeMinor)}, ${p.days}।`,
      p.cod ? "ক্যাশ অন ডেলিভারি আছে।" : "অগ্রিম পেমেন্ট লাগবে।",
      p.free
        ? "আপনার অর্ডারে ডেলিভারি ফ্রি।"
        : p.freeAboveMinor !== null
          ? `${m(p.freeAboveMinor)} বা বেশি অর্ডারে ডেলিভারি ফ্রি${p.gapMinor !== null ? ` (আর ${m(p.gapMinor)})` : ""}।`
          : "",
    ]
      .filter(Boolean)
      .join(" "),
  deliveryNotCovered: (district) => `দুঃখিত, ${district}-এ এখনো ডেলিভারি দিই না।`,
  askDistrict: () => "কোন জেলায় ডেলিভারি নেবেন?",
  unknownDistrict: () => "জেলাটি চিনতে পারিনি। কোন জেলায় ডেলিভারি নেবেন?",
  offers: (lines) => `চলমান অফার:\n${lines.map((l) => `• ${l}`).join("\n")}`,
  offersFor: (product, lines) => `${product}-এ অফার:\n${lines.map((l) => `• ${l}`).join("\n")}`,
  noOffers: () => "এই মুহূর্তে কোনো অফার চলছে না।",
  noOffersFor: (product) => `${product}-এ এখন কোনো অফার নেই।`,
  recommend: (budget, lines) =>
    `${budget !== null ? `${m(budget)}-এর মধ্যে ভালো কিছু` : "কিছু ভালো পছন্দ"}:\n${lines.map((l) => `• ${l}`).join("\n")}`,
  recommendNone: (budget) =>
    budget !== null
      ? `দুঃখিত, ${m(budget)}-এর মধ্যে স্টকে থাকা কোনো পণ্য পাইনি।`
      : "দুঃখিত, মিলে যায় এমন কোনো পণ্য স্টকে পাইনি।",
  policy: (title, summary) => `${title}:\n${summary}`,
  policyMissing: () => "এই তথ্যটি এখনো যোগ করা হয়নি। দোকানের সাথে যোগাযোগ করুন:",
  productInfo: (product, p) =>
    [
      `${product}:`,
      p.description,
      p.ingredients ? `উপাদান: ${p.ingredients}` : null,
      p.shelfLife ? `মেয়াদ: ${p.shelfLife}` : null,
    ]
      .filter(Boolean)
      .join("\n"),
  orderHelp: () =>
    "এখানে অর্ডারের তথ্য দেখা যায় না। অর্ডার নম্বরসহ দোকানে যোগাযোগ করুন, তারা সাথে সাথে সাহায্য করবে:",
  complaint: () =>
    "এর জন্য সত্যিই দুঃখিত। আপনার কথোপকথনটি দোকানের টিমকে জানানো হয়েছে। দ্রুত সমাধানের জন্য সরাসরি যোগাযোগ করুন:",
  human: () => "দোকানের টিমের সাথে এখানে যোগাযোগ করুন:",
  refusal: (lines) =>
    lines.length > 0
      ? `দুঃখিত, আমি দাম বদলাতে বা নতুন ছাড় দিতে পারি না। এখন যে অফারগুলো আছে:\n${lines.map((l) => `• ${l}`).join("\n")}`
      : "দুঃখিত, আমি দাম বদলাতে বা নতুন ছাড় দিতে পারি না, আর এখন কোনো অফার চলছে না।",
  outOfScope: (store) => `আমি শুধু ${store}-এর পণ্য, দাম, অফার আর ডেলিভারি নিয়ে সাহায্য করতে পারি।`,
  fallback: () => "দুঃখিত, বুঝতে পারিনি। পণ্য, দাম, অফার বা ডেলিভারি চার্জ নিয়ে জিজ্ঞেস করতে পারেন।",
  offerHuman: () => "দোকানের টিমের সাথে কথা বলতে চান?",
  days: (min, max) => (min === max ? `${min} দিন` : `${min}–${max} দিন`),
};

export function templatesFor(language: Language): Templates {
  return language === "bn" ? bn : en;
}
