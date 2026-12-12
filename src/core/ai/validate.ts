/**
 * Grounding validator: an AI-written reply reaches the customer only if everything checkable
 * in it is also in FACTS (the engine's own answer). Any doubt → the template is used instead,
 * so a false alarm costs a little style and never correctness.
 */
import { spelledCounts } from "@/core/nlu";
import { detectLanguage, toAsciiDigits } from "@/core/text";
import type { Language } from "@/core/engine/types";

export type ValidationInput = {
  reply: string;
  /** The engine's template answer: the only source of truth. */
  facts: string;
  language: Language;
  /** Every product and offer name of the store. */
  productNames: readonly string[];
  offerNames: readonly string[];
  /** Amounts (in taka) the reply has to say, e.g. the total of a quote. */
  mustMention: readonly number[];
  /** The asked item is out of stock, so the reply has to say so. */
  mustSayOutOfStock: boolean;
  /** Packs in a quote: a total for 3 must not read like the price of one. */
  quantity: number | null;
};

const MAX_LENGTH = 700;

type NumberKind = "money" | "percent" | "size" | "plain";
type FoundNumber = {
  kind: NumberKind;
  value: number;
  /** For sizes: grams or millilitres with the dimension, so 1 kg equals 1000 g. */
  size: string | null;
  start: number;
  end: number;
  raw: string;
};

const MONEY_BEFORE = /(?:৳|\b(?:tk|taka|bdt|rs)\b\.?)\s*[-−]?\s*$/i;
const MONEY_AFTER = /^\s*(?:\/-|(?:tk|taka|takar|bdt)\b|টাকা)/i;
const PERCENT_AFTER = /^\s*(?:%|percent\b|শতাংশ|পার্সেন্ট)/i;
const SIZE_AFTER =
  /^[\s-]*(?:(kgs?|kilos?|kilograms?)\b|(g|gms?|grams?)\b|(ml|millilit(?:er|re)s?)\b|(l|lit(?:er|re)s?)\b|(কেজি|কিলো)|(গ্রাম)|(মিলি(?:লিটার)?|এমএল)|(লিটার))/i;

/** Digits in one script, no thousands separators, so positions stay comparable. */
function prepare(text: string): string {
  return toAsciiDigits(text.normalize("NFKC"))
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/\*\*|__|`/g, "");
}

function findNumbers(text: string): FoundNumber[] {
  return [...text.matchAll(/\d+(?:\.\d+)?/g)].map((m) => {
    const value = Number(m[0]);
    const start = m.index;
    const end = start + m[0].length;
    const before = text.slice(Math.max(0, start - 8), start);
    const after = text.slice(end, end + 14);
    const base = { value, start, end, raw: m[0] };
    if (MONEY_BEFORE.test(before) || MONEY_AFTER.test(after)) {
      return { ...base, kind: "money", size: null };
    }
    if (PERCENT_AFTER.test(after)) return { ...base, kind: "percent", size: null };
    const unit = after.match(SIZE_AFTER);
    if (unit) {
      const mass = unit[1] ?? unit[2] ?? unit[5] ?? unit[6];
      const large = unit[1] ?? unit[4] ?? unit[5] ?? unit[8];
      const amount = Math.round(value * (large ? 1000 : 1));
      return { ...base, kind: "size", size: `${mass ? "g" : "ml"}:${amount}` };
    }
    return { ...base, kind: "plain", size: null };
  });
}

/** Words that promise something. Each is allowed only when the facts say it too. */
const CLAIMS: [string, RegExp][] = [
  ["a discount or offer", /discount|\boffers?\b|\bdeals?\b|\bsale\b|% off|ছাড়|ডিসকাউন্ট|অফার/iu],
  ["something free", /\bfree\b|ফ্রি|বিনামূল্যে/iu],
  ["a refund or replacement", /refund|replace|money back|রিফান্ড|ফেরত|বদলে/iu],
  ["a guarantee", /guarantee|warranty|গ্যারান্টি|ওয়ারেন্টি/iu],
  ["cash on delivery", /cash on delivery|\bcod\b|ক্যাশ অন/iu],
  ["a health effect", /\bcures?\b|\btreats?\b|\bheals?\b|diabet|cancer|নিরাময়|রোগ সার/iu],
  ["a certificate", /certified|certificate|\bbsti\b|\bhalal\b|সার্টিফাই|হালাল/iu],
];
const OUT_OF_STOCK =
  /out of stock|sold out|unavailable|not available|(?:don't|do not) have .{0,40}in stock|স্টকে নেই|স্টক নেই|স্টক শেষ|শেষ হয়ে গেছে|পাওয়া যাচ্ছে না/iu;
/** Amounts spelled out can't be checked, so they are not allowed. */
const SPELLED_AMOUNT =
  /\b(?:hundred|thousand|lakh|hajar)\b|হাজার|লাখ|(?<![\p{L}\p{M}])(?:এক|দুই|তিন|চার|পাঁচ|ছয়|সাত|আট|নয়)?\s?(?:শো|শত|শ)(?![\p{L}\p{M}])/iu;
const CONTACT = /https?:|www\.|[\w.]+@[\w.]+|\b[\w-]+\.(?:com|net|org|bd|shop|app|io)\b/iu;

/** Returns what is wrong with the reply; an empty list means it may be shown. */
export function validateReply(input: ValidationInput): string[] {
  const reply = prepare(input.reply);
  const facts = prepare(input.facts);
  const problems: string[] = [];

  if (!reply.trim()) return ["The reply is empty"];
  if (reply.length > MAX_LENGTH) problems.push("The reply is too long");
  if (detectLanguage(withoutNames(reply, input)) !== input.language) {
    problems.push(`The reply is not in ${input.language === "bn" ? "Bangla" : "English"}`);
  }

  problems.push(...checkNumbers(reply, facts, input.productNames));

  for (const name of [...input.productNames, ...input.offerNames]) {
    if (includes(reply, name) && !includes(facts, name)) {
      problems.push(`“${name}” is not in the facts`);
    }
  }
  for (const [label, pattern] of CLAIMS) {
    if (pattern.test(reply) && !pattern.test(facts)) problems.push(`Promises ${label}`);
  }
  if (SPELLED_AMOUNT.test(reply) && !SPELLED_AMOUNT.test(facts)) {
    problems.push("Spells out an amount instead of using digits");
  }
  if (CONTACT.test(reply) && !CONTACT.test(facts)) problems.push("Adds a link or address");

  const saysOut = OUT_OF_STOCK.test(reply);
  if (input.mustSayOutOfStock && !saysOut) problems.push("Does not say it is out of stock");
  if (saysOut && !OUT_OF_STOCK.test(facts)) problems.push("Says out of stock, the facts don't");

  // A translated product name can't be checked, and may be another product's name.
  const names = input.productNames.filter((name) => includes(facts, name));
  if (input.language === "bn" && names.length > 0 && !names.some((n) => includes(reply, n))) {
    problems.push("Does not use the product's own name");
  }

  const numbers = findNumbers(reply);
  if (input.quantity !== null && input.quantity > 1) {
    const saysQuantity =
      numbers.some((n) => n.kind === "plain" && n.value === input.quantity) ||
      spelledCounts(reply).has(input.quantity);
    if (!saysQuantity) problems.push(`Does not say the price is for ${input.quantity}`);
  }

  const amounts = new Set(numbers.map((n) => n.value));
  for (const amount of input.mustMention) {
    if (!amounts.has(amount)) problems.push(`Leaves out ৳${amount}`);
  }
  return [...new Set(problems)];
}

function checkNumbers(reply: string, facts: string, productNames: readonly string[]): string[] {
  const known = findNumbers(facts);
  const inKind = (kind: NumberKind, value: number) =>
    known.some((n) => n.kind === kind && n.value === value);
  const problems: string[] = [];
  const numbers = findNumbers(reply);

  for (const n of numbers) {
    const ok =
      n.kind === "size"
        ? known.some((k) => k.size === n.size)
        : n.kind === "plain"
          ? known.some((k) => k.value === n.value)
          : inKind(n.kind, n.value);
    if (!ok) problems.push(`${label(n)} is not in the facts`);
  }

  // A real price attached to the wrong product or the wrong size is still a wrong price.
  const factLines = facts.split("\n");
  const names = productNames.filter((name) => includes(facts, name));
  const replyMentions = mentionsOf(reply, names);
  const sizePrices = factLines.flatMap(sizePricePairs);
  for (const n of numbers.filter((x) => x.kind === "money" && inKind("money", x.value))) {
    const product = productFor(reply, n, replyMentions);
    if (product) {
      const own = factLines.filter(
        (line) => includes(line, product) || !names.some((name) => includes(line, name)),
      );
      const belongs = own.some((line) =>
        findNumbers(line).some((k) => k.kind === "money" && k.value === n.value),
      );
      if (!belongs) problems.push(`${label(n)} does not belong to ${product}`);
    }
    const size = sizeOf(reply, n, numbers);
    const pricedSizes = sizePrices.filter((p) => p.price === n.value).map((p) => p.size);
    if (size && pricedSizes.length > 0 && !pricedSizes.includes(size)) {
      problems.push(`${label(n)} is the price of another size`);
    }
  }
  return problems;
}

const label = (n: FoundNumber) =>
  n.kind === "money" ? `৳${n.raw}` : n.kind === "percent" ? `${n.raw}%` : `“${n.raw}”`;

const includes = (text: string, name: string) => text.toLowerCase().includes(name.toLowerCase());

/** Bangla replies keep English product names; those letters must not decide the language. */
function withoutNames(text: string, input: ValidationInput): string {
  let out = text;
  for (const name of [...input.productNames, ...input.offerNames].sort(
    (a, b) => b.length - a.length,
  )) {
    out = out.replaceAll(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), " ");
  }
  return out;
}

type Mention = { name: string; start: number; end: number };

function mentionsOf(text: string, names: readonly string[]): Mention[] {
  const lower = text.toLowerCase();
  const found: Mention[] = [];
  for (const name of [...names].sort((a, b) => b.length - a.length)) {
    for (let at = lower.indexOf(name.toLowerCase()); at >= 0;) {
      const end = at + name.length;
      // Skip a short name inside a longer one that was already found.
      if (!found.some((f) => at < f.end && end > f.start)) found.push({ name, start: at, end });
      at = lower.indexOf(name.toLowerCase(), end);
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

/** The product an amount talks about: "৳980 for X", else the last one named before it. */
function productFor(text: string, n: FoundNumber, mentions: Mention[]): string | null {
  const next = mentions.find((m) => m.start >= n.end);
  if (next && /^\s*(?:taka|tk)?\s*for\s+(?:the\s+|our\s+)?$/i.test(text.slice(n.end, next.start))) {
    return next.name;
  }
  const before = mentions.filter((m) => m.end <= n.start);
  return before[before.length - 1]?.name ?? next?.name ?? null;
}

/** "৳520 for 500 g": the size that an amount is given for. */
function sizeAfter(text: string, n: FoundNumber, numbers: FoundNumber[]): FoundNumber | null {
  const next = numbers.find((x) => x.start >= n.end);
  if (next?.kind !== "size") return null;
  const between = text.slice(n.end, next.start);
  return /^\s*(?:taka|tk)?\s*(?:for|per)\s+(?:the\s+|a\s+)?$/i.test(between) ? next : null;
}

/** The size an amount belongs to: "৳520 for 500 g", or "500 g is ৳520" in the same sentence. */
function sizeOf(text: string, n: FoundNumber, numbers: FoundNumber[]): string | null {
  const after = sizeAfter(text, n, numbers);
  if (after) return after.size;
  const earlier = numbers.filter((x) => x.end <= n.start && x.kind !== "plain");
  const previous = earlier.pop();
  if (previous?.kind !== "size" || n.start - previous.end > 30) return null;
  const owner = earlier.pop();
  if (owner?.kind === "money" && sizeAfter(text, owner, numbers) === previous) return null;
  return /[.!?।\n]/.test(text.slice(previous.end, n.start)) ? null : previous.size;
}

function sizePricePairs(line: string): { size: string; price: number }[] {
  const numbers = findNumbers(line);
  return numbers.flatMap((n) => {
    const size = n.kind === "money" ? sizeOf(line, n, numbers) : null;
    return size ? [{ size, price: n.value }] : [];
  });
}
