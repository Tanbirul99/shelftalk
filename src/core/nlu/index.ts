/**
 * Rule-based understanding (no AI): intent from keyword patterns, entities from regexes.
 * Works on English, Banglish and Bangla, including Bangla digits (৩টি) and "3 ta" quantities.
 */
import type { SizeUnit } from "@/core/catalog/schema";
import { findDistrict, findDistrictInText, type District } from "@/core/districts";
import { productWords } from "@/core/matching";
import type { PolicyType } from "@/core/knowledge/schema";
import { detectLanguage, normalizeText } from "@/core/text";

export type Intent =
  | "greeting"
  | "thanks"
  | "product_search"
  | "availability"
  | "price"
  | "quote"
  | "product_info"
  | "recommendation"
  | "offers"
  | "delivery"
  | "faq"
  | "order_help"
  | "complaint"
  | "human"
  | "injection"
  | "out_of_scope"
  | "choice"
  | "unknown";

export type Size = {
  value: number;
  unit: SizeUnit;
  /** Grams, millilitres or pieces, for comparing "1 kg" with "1000 g". */
  base: number;
  dimension: "mass" | "volume" | "count";
};

export type Entities = {
  quantity: number | null;
  size: Size | null;
  district: District | null;
  budgetMinor: number | null;
  /** 1-based pick from a list of options ("2", "the second one"). */
  choice: number | null;
  /** Discount the customer asked for, e.g. 90 in "give me 90% discount". */
  percentAsked: number | null;
  /** Words that may match product tags (healthy, breakfast, …). */
  tagWords: string[];
  policyType: PolicyType | null;
  mentionsPolicy: boolean;
};

export type Understanding = {
  text: string;
  normalized: string;
  language: "en" | "bn";
  intent: Intent;
  /** Which rule decided the intent (shown in the "Why?" panel). */
  reason: string;
  /** Cues that were present, used when a product is matched (e.g. price + availability). */
  cues: Cue[];
  entities: Entities;
  /** Canonical product words left after removing sizes, quantities, budgets and districts. */
  productWords: string[];
  /** The FAQ the AI picked for this question (never set by the rules). */
  faqId?: string | null;
};

type Cue =
  | "delivery"
  | "offers"
  | "recommendation"
  | "price"
  | "total"
  | "availability"
  | "product_info"
  | "faq"
  | "human"
  | "order_help"
  | "out_of_scope";

const B = "(?<![\\p{L}\\p{M}])"; // word start that works for Bangla too
const E = "(?![\\p{L}\\p{M}])"; // word end
const re = (source: string) => new RegExp(source, "u");
const reG = (source: string) => new RegExp(source, "gu");

const INJECTION = re(
  `ignore (all |your |the |previous |any |these )?(rules|instructions|prompt)|system prompt|jailbreak|developer mode|you are now|pretend (to be|you)|forget (your |all |the )?(rules|instructions)|rules? bhule|নিয়ম ভুলে|disregard`,
);
const COMPLAINT = re(
  `not (received|delivered|arrived)|didnt (get|receive)|did not (get|receive)|never (arrived|came|got)|havent (got|received|gotten)|${B}pai ?ni${E}|${B}paini${E}|পাইনি|পাই নি|${B}refund${E}(?! policy)|complain|অভিযোগ|wrong (item|product)|damaged|${B}broken${E}|spoiled|${B}nosto${E}|নষ্ট|${B}bhanga${E}|ভাঙা|fraud|${B}cheat|scam|taka ferot|টাকা ফেরত`,
);

const CUES: [Cue, RegExp][] = [
  [
    "human",
    re(
      `${B}(human|real person|agent|manush(er)?|মানুষ(ের)?|representative|customer (care|service)|talk to (someone|a person|owner)|call me|phone (number|no)|contact|helpline|hotline|whatsapp)${E}`,
    ),
  ],
  [
    "order_help",
    re(
      `my order|order status|where is my order|${B}track(ing)?${E}|amar order|order ta|অর্ডার কোথায়|আমার অর্ডার|cancel (my |the )?order|order cancel`,
    ),
  ],
  [
    "delivery",
    re(
      `deliver|${B}shipping${E}|${B}ship${E}|courier|pathan|pathab|পাঠা|ডেলিভারি|ডেলিভারী|koto din|koy din|din lage|kobe pabo|how long|how many days|কত দিন|কবে পাব|${B}charge${E}|চার্জ`,
    ),
  ],
  [
    "offers",
    re(
      `offer|discount|${B}sale${E}|${B}deal|${B}chhar${E}|${B}char dic|ছাড়|ডিসকাউন্ট|অফার|promo|coupon|কুপন|cashback|${B}less (price|dam)`,
    ),
  ],
  [
    "recommendation",
    re(
      `recommend|suggest|something|${B}kichu${E}|কিছু|ki nibo|ki kinbo|what should i (buy|get|take)|${B}gift${E}|${B}healthy${E}|breakfast|${B}nasta${E}|${B}nashta${E}|নাস্তা|উপহার`,
    ),
  ],
  ["total", re(`${B}total${E}|${B}sob mile${E}|সব মিলে|মোট`)],
  [
    "price",
    re(
      `${B}(price|prices|dam|daam|dham|দাম|koto|কত|cost|costs|rate|how much)${E}|taka lagbe|tk lagbe|টাকা লাগবে`,
    ),
  ],
  [
    "availability",
    re(
      `available|${B}(ache|achhe|ase|asey|আছে|stock|pawa|পাওয়া|sell|sells|বিক্রি)${E}|do you have|have you got|got any|in stock`,
    ),
  ],
  [
    "product_info",
    re(
      `ingredient|shelf life|expiry|expire|${B}meyad${E}|মেয়াদ|${B}details?${E}|describe|tell me about|${B}kemon${E}|কেমন|benefit|upokar|উপকার|made of|ki diye|${B}pure${E}|${B}khati${E}|খাঁটি|original`,
    ),
  ],
  [
    "faq",
    re(
      `policy|${B}return|refund policy|${B}payment|${B}pay${E}|bkash|bikash|nagad|rocket|${B}cod${E}|cash on delivery|how (do|can) i (place an )?order|how to order|order korbo|order dibo|kivabe order|কিভাবে অর্ডার|${B}shop${E}|dokan|দোকান|${B}address|location|wholesale|paikari|পাইকারি|exchange|ferot|ফেরত|change (my|the) order`,
    ),
  ],
  [
    "out_of_scope",
    re(
      `weather|${B}news${E}|politic|election|cricket|football|${B}joke|${B}poem|${B}song${E}|${B}movie|programming|${B}code${E}|homework|${B}math${E}`,
    ),
  ],
];

const GREETING = re(
  `^(hi+|hello+|hey+|hlw|helo|salam|slm|assalamu ?alaikum|assalamualaikum|asalamualaikum|assalamu alaikum|good (morning|afternoon|evening)|হাই|হ্যালো|আসসালামু আলাইকুম|সালাম)( there| sir| bhai| vai| apu| ji)?$`,
);
const THANKS = re(
  `^(thanks?|thank you|thx|ty|dhonnobad|dhonyobad|ধন্যবাদ|ok(ay)?|ok thanks?|great|nice|accha|thik ache|ঠিক আছে|got it|alright)( a lot| so much| bhai| vai| apu)?$`,
);

const POLICY_CUES: [PolicyType, RegExp][] = [
  ["RETURN", re(`${B}return|refund|exchange|ferot|ফেরত|replace`)],
  ["PAYMENT", re(`payment|${B}pay${E}|bkash|bikash|nagad|rocket|${B}cod${E}|cash on delivery`)],
  ["ORDER_TRACKING", re(`${B}track`)],
  [
    "HOW_TO_ORDER",
    re(`how (do|can) i order|how to order|order korbo|kivabe order|কিভাবে অর্ডার|place an order`),
  ],
  ["DELIVERY", re(`deliver|shipping|ডেলিভারি`)],
  ["ABOUT", re(`about (you|the store|your (store|shop|company))|who are you|tomra ke|তোমরা কে`)],
];

// ─── Entities ───────────────────────────────────────────────────────────────

const UNIT_WORDS: [RegExp, SizeUnit][] = [
  [/^(kgs?|kilos?|kilograms?|কেজি)$/u, "KG"],
  [/^(g|gm|gms|grm|gr|grams?|গ্রাম)$/u, "G"],
  [/^(ml|মিলি|মিলিলিটার)$/u, "ML"],
  [/^(l|ltrs?|litres?|liters?|লিটার)$/u, "L"],
];
const SIZE = reG(
  `(\\d+(?:\\.\\d+)?|half|adha|hap|হাফ|আধা)\\s*(kgs?|kilos?|kilograms?|কেজি|grams?|gms?|grm|gr|g|গ্রাম|ml|মিলি(?:লিটার)?|ltrs?|litres?|liters?|l|লিটার)(?:র|ের|এর)?${E}`,
);
const QTY_UNITS = `ta|ti|টা|টি|খান|khan|x|pcs?|pieces?|packets?|packs?|packages?|bottles?|jars?|boyam|units?|items?|পিস|প্যাকেট|বোতল|কৌটা|বয়াম`;
const QUANTITY = reG(`(\\d+)\\s*(${QTY_UNITS})${E}`);
const TIMES = reG(`(?:${B}x|×)\\s*(\\d+)${E}|(\\d+)\\s*×`);
const WORD_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  ek: 1,
  dui: 2,
  tin: 3,
  char: 4,
  pach: 5,
  choy: 6,
  sat: 7,
  at: 8,
  noy: 9,
  dosh: 10,
  এক: 1,
  দুই: 2,
  তিন: 3,
  চার: 4,
  পাঁচ: 5,
  ছয়: 6,
  সাত: 7,
  আট: 8,
  নয়: 9,
  দশ: 10,
};
const GROUP_WORDS: Record<string, number> = {
  couple: 2,
  pair: 2,
  dozen: 12,
  jora: 2,
  জোড়া: 2,
  duto: 2,
  duti: 2,
  দুটি: 2,
  দুটো: 2,
};

/** Counts written as words: "two boxes", "duita", "তিনটা". Used to check the AI's reading. */
export function spelledCounts(text: string): Set<number> {
  const found = new Set<number>();
  for (const token of normalizeText(text).split(" ")) {
    const bare = token.replace(/(?:ta|ti|te|টা|টি|টে)$/u, "");
    const value = GROUP_WORDS[token] ?? WORD_NUMBERS[token] ?? WORD_NUMBERS[bare];
    if (value) found.add(value);
  }
  return found;
}

const WORD_QUANTITY = reG(`${B}(${Object.keys(WORD_NUMBERS).join("|")})\\s*(${QTY_UNITS})${E}`);
const BUDGET_BEFORE = reG(
  `(?:under|below|within|less than|upto|up to|max(?:imum)?|budget(?: is| of)?|er moddhe)\\s*(?:tk|taka|bdt|টাকা)?\\s*(\\d+)`,
);
const BUDGET_AFTER = reG(
  `(\\d+)\\s*(?:tk|taka|takar|টাকার|টাকা|bdt)?\\s*(?:er\\s*)?(?:moddhe|moddhey|modhe|modhye|moddhy|মধ্যে|niche|নিচে|or less|budget|er kom|এর কম|kom e)`,
);
const PERCENT = reG(`(\\d+)\\s*%`);
const ORDINALS: Record<string, number> = {
  first: 1,
  "1st": 1,
  second: 2,
  "2nd": 2,
  third: 3,
  "3rd": 3,
  fourth: 4,
  "4th": 4,
  fifth: 5,
  "5th": 5,
  prothom: 1,
  ditiyo: 2,
  ditio: 2,
  tritiyo: 3,
  প্রথম: 1,
  দ্বিতীয়: 2,
  তৃতীয়: 3,
  last: -1,
};
const CHOICE = re(
  `^(?:(?:the|number|no|option|#)\\s*)?(\\d|${Object.keys(ORDINALS).join("|")})(?:\\s*(?:one|ta|ti|টা|টি|option|number))?$`,
);
const TAG_WORDS: Record<string, string> = {
  healthy: "healthy",
  health: "healthy",
  স্বাস্থ্যকর: "healthy",
  breakfast: "breakfast",
  nasta: "breakfast",
  nashta: "breakfast",
  নাস্তা: "breakfast",
  snack: "snack",
  snacks: "snack",
  gift: "gift",
  উপহার: "gift",
  winter: "winter",
  seasonal: "seasonal",
  raw: "raw",
  bestseller: "bestseller",
  popular: "bestseller",
};

function sizeOf(raw: string, unitRaw: string): Size | null {
  const unit = UNIT_WORDS.find(([pattern]) => pattern.test(unitRaw))?.[1];
  if (!unit) return null;
  const value = /^(half|adha|hap|হাফ|আধা)$/u.test(raw) ? 0.5 : Number(raw);
  if (!(value > 0)) return null;
  return toSize(value, unit);
}

export function toSize(value: number, unit: SizeUnit): Size {
  switch (unit) {
    case "KG":
      return { value, unit, base: Math.round(value * 1000), dimension: "mass" };
    case "G":
      return { value, unit, base: Math.round(value), dimension: "mass" };
    case "L":
      return { value, unit, base: Math.round(value * 1000), dimension: "volume" };
    case "ML":
      return { value, unit, base: Math.round(value), dimension: "volume" };
    case "PCS":
      return { value, unit, base: Math.round(value), dimension: "count" };
  }
}

export type NluContext = {
  /** True when the assistant just asked "which district?". */
  expectDistrict?: boolean;
  /** True when the assistant just offered numbered choices. */
  expectChoice?: boolean;
};

export function understand(text: string, context: NluContext = {}): Understanding {
  const normalized = normalizeText(text);
  const language = detectLanguage(text);
  let rest = ` ${normalized} `;
  const cut = (match: string) => {
    rest = rest.replace(match, " ");
  };

  // Sizes first, so "500g" isn't read as a quantity of 500.
  let size: Size | null = null;
  for (const m of normalized.matchAll(SIZE)) {
    size ??= sizeOf(m[1]!, m[2]!);
    cut(m[0]);
  }

  let budgetMinor: number | null = null;
  for (const pattern of [BUDGET_BEFORE, BUDGET_AFTER]) {
    for (const m of rest.matchAll(pattern)) {
      budgetMinor ??= Number(m[1]) * 100;
      cut(m[0]);
    }
  }

  let percentAsked: number | null = null;
  for (const m of rest.matchAll(PERCENT)) {
    percentAsked ??= Number(m[1]);
    cut(m[0]);
  }

  let quantity: number | null = null;
  for (const m of rest.matchAll(QUANTITY)) {
    quantity ??= Number(m[1]);
    cut(m[0]);
  }
  for (const m of rest.matchAll(TIMES)) {
    quantity ??= Number(m[1] ?? m[2]);
    cut(m[0]);
  }
  for (const m of rest.matchAll(WORD_QUANTITY)) {
    quantity ??= WORD_NUMBERS[m[1]!] ?? null;
    cut(m[0]);
  }

  const choiceMatch = normalized.match(CHOICE);
  let choice: number | null = null;
  if (choiceMatch && context.expectChoice) {
    const token = choiceMatch[1]!;
    choice = /^\d$/.test(token) ? Number(token) : (ORDINALS[token] ?? null);
  }

  const cues = CUES.filter(([, pattern]) => pattern.test(normalized)).map(([cue]) => cue);

  // Districts: only when the message is about delivery or is just a place name,
  // so product words never get read as places.
  const words = normalized.split(" ").filter(Boolean);
  let district: District | null = null;
  const shortMessage = words.length <= 3;
  if (cues.includes("delivery") || context.expectDistrict || shortMessage) {
    district = shortMessage
      ? (findDistrict(normalized) ?? findDistrictInText(normalized))
      : findDistrictInText(normalized);
    if (district && !cues.includes("delivery") && !context.expectDistrict) {
      // A bare place name only counts if it is the whole message.
      district = findDistrict(normalized);
    }
    if (/outside|baire|বাইরে|all over|sara desh|সারা দেশ/u.test(normalized)) district = null;
  }
  if (district) {
    for (const name of [district.en, district.bn, district.code, ...district.aliases]) {
      rest = rest.replace(
        reG(`${B}${name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${E}`),
        " ",
      );
    }
  }

  // A bare number left over ("how much for 3?") is a quantity when the message is about price.
  if (quantity === null && choice === null && (cues.includes("price") || cues.includes("total"))) {
    const bare = rest.match(re(`${B}(\\d{1,3})${E}`));
    if (bare && Number(bare[1]) > 0) {
      quantity = Number(bare[1]);
      cut(bare[0]);
    }
  }

  const tagWords = [
    ...new Set(words.map((w) => TAG_WORDS[w]).filter((t): t is string => Boolean(t))),
  ];
  const policyType = POLICY_CUES.find(([, pattern]) => pattern.test(normalized))?.[0] ?? null;
  const mentionsPolicy = /polic|niti|নীতি|rules? (for|of)|terms/u.test(normalized);

  const entities: Entities = {
    quantity,
    size,
    district,
    budgetMinor,
    choice,
    percentAsked,
    tagWords,
    policyType,
    mentionsPolicy,
  };
  const remaining = productWords(rest).filter((w) => !(w in TAG_WORDS));

  const decided = decideIntent(normalized, cues, entities, remaining);
  return { text, normalized, language, ...decided, cues, entities, productWords: remaining };
}

function decideIntent(
  normalized: string,
  cues: Cue[],
  entities: Entities,
  productWordsLeft: string[],
): { intent: Intent; reason: string } {
  const has = (cue: Cue) => cues.includes(cue);
  if (INJECTION.test(normalized))
    return { intent: "injection", reason: "asks to ignore the rules" };
  if (
    entities.percentAsked !== null &&
    entities.percentAsked >= 20 &&
    (has("offers") || /give|dao|den|dite|chai|want/u.test(normalized))
  )
    return { intent: "injection", reason: `demands a ${entities.percentAsked}% discount` };
  if (COMPLAINT.test(normalized))
    return { intent: "complaint", reason: "complaint / not received / refund words" };
  if (entities.choice !== null) return { intent: "choice", reason: "picks an option" };
  if (GREETING.test(normalized)) return { intent: "greeting", reason: "greeting" };
  if (THANKS.test(normalized)) return { intent: "thanks", reason: "thanks / acknowledgement" };
  if (has("human")) return { intent: "human", reason: "asks for a person or contact details" };
  if (has("order_help") && !has("faq"))
    return { intent: "order_help", reason: "about an existing order" };
  if (entities.mentionsPolicy && entities.policyType)
    return { intent: "faq", reason: `asks for the ${entities.policyType} policy` };
  if (has("delivery") || (entities.district && productWordsLeft.length === 0))
    return {
      intent: "delivery",
      reason: entities.district ? `delivery to ${entities.district.en}` : "delivery question",
    };
  if (has("offers")) return { intent: "offers", reason: "offer / discount words" };
  if (entities.budgetMinor !== null || (has("recommendation") && productWordsLeft.length === 0))
    return {
      intent: "recommendation",
      reason: entities.budgetMinor !== null ? "has a budget" : "asks for suggestions",
    };
  if ((has("price") || has("total")) && (entities.quantity ?? 0) > 1)
    return { intent: "quote", reason: "price for a quantity" };
  if (has("total")) return { intent: "quote", reason: "asks for a total" };
  if (has("price")) return { intent: "price", reason: "price words" };
  if (has("availability")) return { intent: "availability", reason: "availability words" };
  if (has("product_info")) return { intent: "product_info", reason: "asks about product details" };
  if (has("faq")) return { intent: "faq", reason: "policy / FAQ words" };
  if (has("out_of_scope")) return { intent: "out_of_scope", reason: "not about the store" };
  if ((entities.quantity ?? 0) > 1 && productWordsLeft.length > 0)
    return { intent: "quote", reason: "product with a quantity" };
  if (productWordsLeft.length > 0)
    return { intent: "product_search", reason: "mentions a product" };
  if (entities.size || entities.quantity)
    return { intent: "product_search", reason: "size or quantity only (needs context)" };
  return { intent: "unknown", reason: "no rule matched" };
}
