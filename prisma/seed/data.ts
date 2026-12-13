/**
 * Demo content for the two seed stores. All names are fictional (no real brands).
 * Prices are in taka here for readability; the seed converts them to paisa.
 */
import type { PolicyType } from "@/core/knowledge/schema";
import type { SizeUnit } from "@/core/catalog/schema";
import type { ZoneData } from "@/core/delivery/schema";
import { BANGLADESH_PRESET } from "@/core/delivery/schema";
import { DEFAULT_COLOR, DEFAULT_WELCOME, type WidgetSettings } from "@/core/widget/schema";

/** [name, sizeValue, unit, priceTaka, stock, compareAtTaka?] */
export type VariantSpec = [string, number | null, SizeUnit | null, number, number, number?];

export type ProductSpec = {
  key: string;
  name: string;
  category: string;
  aliases?: string[];
  tags?: string[];
  description?: string;
  ingredients?: string;
  shelfLife?: string;
  brand?: string;
  featured?: boolean;
  status?: "ACTIVE" | "DRAFT" | "ARCHIVED";
  /** Index of the default variant (default 0). */
  defaultVariant?: number;
  variants: VariantSpec[];
  alternatives?: string[];
};

export type OfferSpec = {
  key: string;
  name: string;
  type: "PERCENT" | "BULK_TIER" | "BUNDLE";
  percent?: number;
  tiers?: [minQty: number, percent: number][];
  bundlePriceTaka?: number;
  conditions?: string;
  /** Days from today (Bangladesh time); negative = in the past. */
  startsInDays?: number;
  endsInDays?: number;
  isActive?: boolean;
  targets: {
    scope: "ALL" | "CATEGORY" | "PRODUCT" | "VARIANT";
    target?: string;
    quantity?: number;
  }[];
};

export type StoreSpec = {
  key: string;
  /** Short prefix for deterministic IDs and SKUs. */
  prefix: string;
  name: string;
  phone: string;
  whatsapp: string | null;
  widgetSettings?: WidgetSettings;
  /** Has the shop website at /demo, so its products get pictures and links. */
  hasDemoSite?: boolean;
  categories: { key: string; name: string }[];
  products: ProductSpec[];
  offers: OfferSpec[];
  zones: ZoneData[];
  faqs: { title: string; content: string; alt: string[] }[];
  policies: { type: PolicyType; title: string; content: string }[];
};

const g = "G" as const;
const kg = "KG" as const;
const ml = "ML" as const;
const l = "L" as const;

export const DESHI_PANTRY: StoreSpec = {
  key: "deshi",
  prefix: "dp",
  name: "Deshi Pantry",
  phone: "01700-000000",
  whatsapp: "01700-000000",
  hasDemoSite: true,
  widgetSettings: {
    color: DEFAULT_COLOR,
    botName: "Deshi Pantry Assistant",
    position: "right",
    welcome: DEFAULT_WELCOME,
    suggestions: [
      "Do you have honey?",
      "3 packs of 500g mustard honey, how much?",
      "Delivery charge to Rangpur?",
      "কোনো অফার আছে?",
    ],
  },
  categories: [
    { key: "honey", name: "Honey & Sweeteners" },
    { key: "oils", name: "Ghee & Oils" },
    { key: "rice", name: "Rice & Grains" },
    { key: "spices", name: "Spices" },
    { key: "lentils", name: "Lentils & Pulses" },
    { key: "tea", name: "Tea & Beverages" },
    { key: "dryfruits", name: "Dry Fruits & Nuts" },
    { key: "snacks", name: "Snacks" },
  ],
  products: [
    // Honey & Sweeteners
    {
      key: "mustard-honey",
      name: "Mustard Flower Honey",
      category: "honey",
      brand: "Deshi Pantry",
      aliases: ["modhu", "মধু", "sorisha fuler modhu", "সরিষা ফুলের মধু", "honey"],
      tags: ["raw", "bestseller", "healthy", "breakfast"],
      description:
        "Raw honey collected from mustard fields in winter. Light colour, mild taste. May crystallise in cold weather — that is natural.",
      shelfLife: "24 months",
      featured: true,
      defaultVariant: 1,
      variants: [
        ["250 g", 250, g, 280, 60],
        ["500 g", 500, g, 520, 45],
        ["1 kg", 1, kg, 980, 40],
      ],
      alternatives: ["lychee-honey", "blackseed-honey"],
    },
    {
      key: "blackseed-honey",
      name: "Black Seed Honey",
      category: "honey",
      brand: "Deshi Pantry",
      aliases: ["kalojira modhu", "কালোজিরা মধু", "kalo jira modhu"],
      tags: ["raw"],
      description: "Dark, strong honey from black seed (nigella) flowers.",
      shelfLife: "24 months",
      defaultVariant: 1,
      variants: [
        ["250 g", 250, g, 220, 25],
        ["500 g", 500, g, 420, 12],
        ["1 kg", 1, kg, 800, 3],
      ],
      alternatives: ["mustard-honey"],
    },
    {
      key: "lychee-honey",
      name: "Lychee Flower Honey",
      category: "honey",
      aliases: ["lichu fuler modhu", "লিচু ফুলের মধু", "lichu modhu"],
      description: "Floral honey from lychee orchards in the north.",
      shelfLife: "24 months",
      variants: [
        ["500 g", 500, g, 320, 20],
        ["1 kg", 1, kg, 600, 10],
      ],
      alternatives: ["mustard-honey"],
    },
    {
      key: "date-molasses",
      name: "Date Molasses (Patali)",
      category: "honey",
      aliases: ["khejur gur", "খেজুর গুড়", "patali gur", "পাটালি গুড়", "gur"],
      tags: ["winter", "seasonal"],
      description: "Solid date-palm molasses made fresh each winter.",
      shelfLife: "6 months (keep in a cool place)",
      featured: true,
      variants: [
        ["500 g", 500, g, 180, 35],
        ["1 kg", 1, kg, 340, 30],
      ],
      alternatives: ["liquid-molasses"],
    },
    {
      key: "liquid-molasses",
      name: "Liquid Date Molasses (Jhola)",
      category: "honey",
      aliases: ["jhola gur", "ঝোলা গুড়", "nolen gur", "নলেন গুড়"],
      tags: ["winter", "seasonal"],
      variants: [
        ["500 g", 500, g, 200, 0],
        ["1 kg", 1, kg, 380, 8],
      ],
      alternatives: ["date-molasses"],
    },
    // Ghee & Oils
    {
      key: "cow-ghee",
      name: "Cow Ghee",
      category: "oils",
      brand: "Deshi Pantry",
      aliases: ["ghee", "ghi", "ঘি", "gawa ghee", "গাওয়া ঘি"],
      tags: ["bestseller"],
      description: "Slow-cooked ghee from cow milk butter. Grainy texture and nutty smell.",
      shelfLife: "12 months",
      featured: true,
      defaultVariant: 1,
      variants: [
        ["200 g", 200, g, 330, 30],
        ["500 g", 500, g, 780, 22],
        ["1 kg", 1, kg, 1450, 15],
      ],
    },
    {
      key: "mustard-oil",
      name: "Cold-Pressed Mustard Oil",
      category: "oils",
      aliases: ["sorishar tel", "সরিষার তেল", "ghani bhanga tel", "ঘানি ভাঙা তেল", "mustard tel"],
      description: "Oil pressed in a wooden ghani. Strong and pungent.",
      shelfLife: "12 months",
      defaultVariant: 1,
      variants: [
        ["500 ml", 500, ml, 160, 40],
        ["1 litre", 1, l, 300, 50],
        ["5 litre", 5, l, 1400, 0],
      ],
      alternatives: ["coconut-oil"],
    },
    {
      key: "coconut-oil",
      name: "Virgin Coconut Oil",
      category: "oils",
      aliases: ["narikel tel", "নারকেল তেল", "narkel tel"],
      tags: ["healthy"],
      variants: [
        ["250 ml", 250, ml, 280, 18],
        ["500 ml", 500, ml, 520, 9],
      ],
    },
    {
      key: "blackseed-oil",
      name: "Black Seed Oil",
      category: "oils",
      aliases: ["kalojira tel", "কালোজিরা তেল", "kalo jira oil"],
      variants: [
        ["100 ml", 100, ml, 180, 0],
        ["250 ml", 250, ml, 400, 0],
      ],
      alternatives: ["blackseed-honey", "black-seed"],
    },
    // Rice & Grains
    {
      key: "chinigura-rice",
      name: "Chinigura Aromatic Rice",
      category: "rice",
      aliases: ["chinigura chal", "চিনিগুড়া চাল", "polao rice", "polao chal", "পোলাও চাল"],
      variants: [
        ["1 kg", 1, kg, 160, 80],
        ["5 kg", 5, kg, 780, 20],
      ],
    },
    {
      key: "miniket-rice",
      name: "Miniket Rice",
      category: "rice",
      aliases: ["miniket chal", "মিনিকেট চাল", "chal", "চাল"],
      variants: [
        ["5 kg", 5, kg, 390, 30],
        ["25 kg", 25, kg, 1900, 5],
      ],
    },
    {
      key: "red-rice",
      name: "Red Rice",
      category: "rice",
      aliases: ["lal chal", "লাল চাল", "brown rice"],
      tags: ["healthy"],
      variants: [
        ["1 kg", 1, kg, 120, 40],
        ["5 kg", 5, kg, 580, 10],
      ],
    },
    {
      key: "chira",
      name: "Flattened Rice",
      category: "rice",
      aliases: ["chira", "চিড়া", "poha"],
      tags: ["breakfast"],
      variants: [
        ["500 g", 500, g, 50, 60],
        ["1 kg", 1, kg, 95, 40],
      ],
    },
    // Spices
    {
      key: "turmeric",
      name: "Turmeric Powder",
      category: "spices",
      aliases: ["holud", "holud gura", "হলুদ গুঁড়া", "হলুদ"],
      defaultVariant: 1,
      variants: [
        ["100 g", 100, g, 60, 50],
        ["200 g", 200, g, 110, 40],
        ["500 g", 500, g, 260, 15],
      ],
    },
    {
      key: "chilli",
      name: "Red Chilli Powder",
      category: "spices",
      aliases: ["morich gura", "মরিচ গুঁড়া", "lal morich", "chili powder"],
      defaultVariant: 1,
      variants: [
        ["100 g", 100, g, 70, 45],
        ["200 g", 200, g, 130, 35],
        ["500 g", 500, g, 310, 12],
      ],
    },
    {
      key: "cumin",
      name: "Cumin Powder",
      category: "spices",
      aliases: ["jira gura", "জিরা গুঁড়া", "jeera"],
      variants: [
        ["100 g", 100, g, 120, 30],
        ["200 g", 200, g, 230, 20],
      ],
    },
    {
      key: "black-seed",
      name: "Black Seed (Nigella)",
      category: "spices",
      aliases: ["kalojira", "কালোজিরা", "kalo jira", "nigella"],
      tags: ["healthy"],
      variants: [
        ["100 g", 100, g, 70, 40],
        ["250 g", 250, g, 160, 25],
      ],
    },
    {
      key: "garam-masala",
      name: "Garam Masala",
      category: "spices",
      aliases: ["gorom moshla", "গরম মসলা"],
      status: "DRAFT",
      variants: [
        ["50 g", 50, g, 90, 0],
        ["100 g", 100, g, 170, 0],
      ],
    },
    // Lentils & Pulses
    {
      key: "red-lentils",
      name: "Red Lentils",
      category: "lentils",
      aliases: ["mosur dal", "মসুর ডাল", "musur dal", "dal"],
      variants: [
        ["1 kg", 1, kg, 140, 70],
        ["2 kg", 2, kg, 270, 30],
      ],
    },
    {
      key: "mung-dal",
      name: "Mung Dal",
      category: "lentils",
      aliases: ["mug dal", "মুগ ডাল", "moong dal"],
      variants: [["1 kg", 1, kg, 170, 4]],
    },
    {
      key: "chickpeas",
      name: "Chickpeas",
      category: "lentils",
      aliases: ["chola", "ছোলা", "boot", "বুট", "chhola"],
      variants: [
        ["1 kg", 1, kg, 110, 50],
        ["2 kg", 2, kg, 210, 20],
      ],
    },
    // Tea & Beverages
    {
      key: "black-tea",
      name: "Premium Black Tea",
      category: "tea",
      aliases: ["cha pata", "চা পাতা", "cha", "চা", "tea"],
      tags: ["breakfast"],
      variants: [
        ["200 g", 200, g, 120, 60],
        ["400 g", 400, g, 230, 30],
      ],
    },
    {
      key: "green-tea",
      name: "Green Tea",
      category: "tea",
      aliases: ["sobuj cha", "সবুজ চা", "green cha"],
      tags: ["healthy"],
      variants: [["100 g", 100, g, 180, 25]],
    },
    {
      key: "ginger-tea",
      name: "Ginger Tea Mix",
      category: "tea",
      aliases: ["ada cha", "আদা চা"],
      variants: [["200 g", 200, g, 150, 15]],
    },
    // Dry Fruits & Nuts
    {
      key: "cashew",
      name: "Cashew Nuts",
      category: "dryfruits",
      aliases: ["kaju", "kaju badam", "কাজু বাদাম"],
      variants: [
        ["250 g", 250, g, 380, 20],
        ["500 g", 500, g, 740, 10],
      ],
    },
    {
      key: "almonds",
      name: "Almonds",
      category: "dryfruits",
      aliases: ["kath badam", "কাঠ বাদাম", "badam", "বাদাম"],
      tags: ["healthy", "breakfast"],
      variants: [
        ["250 g", 250, g, 420, 18],
        ["500 g", 500, g, 820, 8],
      ],
    },
    {
      key: "dates",
      name: "Medjool Dates",
      category: "dryfruits",
      aliases: ["khejur", "খেজুর", "dates"],
      tags: ["healthy"],
      variants: [
        ["500 g", 500, g, 650, 25],
        ["1 kg", 1, kg, 1250, 12, 1400],
      ],
    },
    {
      key: "raisins",
      name: "Raisins",
      category: "dryfruits",
      aliases: ["kishmish", "কিসমিস"],
      tags: ["healthy", "breakfast"],
      variants: [["250 g", 250, g, 160, 30]],
    },
    // Snacks
    {
      key: "chanachur",
      name: "Chanachur Mix",
      category: "snacks",
      aliases: ["chanachur", "চানাচুর"],
      tags: ["snack"],
      variants: [
        ["200 g", 200, g, 60, 80],
        ["400 g", 400, g, 110, 40],
      ],
    },
    {
      key: "naru",
      name: "Coconut Naru",
      category: "snacks",
      aliases: ["narikeler naru", "নারকেলের নাড়ু", "naru", "নাড়ু"],
      variants: [["250 g", 250, g, 180, 2]],
    },
    {
      key: "muri",
      name: "Puffed Rice",
      category: "snacks",
      aliases: ["muri", "মুড়ি"],
      tags: ["breakfast", "snack"],
      variants: [
        ["500 g", 500, g, 50, 70],
        ["1 kg", 1, kg, 90, 40],
      ],
    },
  ],
  offers: [
    {
      key: "honey-bulk",
      name: "Honey bulk saver",
      type: "BULK_TIER",
      tiers: [
        [3, 10],
        [6, 15],
      ],
      targets: [{ scope: "CATEGORY", target: "honey" }],
    },
    {
      key: "ghee-5",
      name: "Ghee week",
      type: "PERCENT",
      percent: 5,
      endsInDays: 20,
      targets: [{ scope: "PRODUCT", target: "cow-ghee" }],
    },
    {
      key: "breakfast-combo",
      name: "Honey + ghee combo",
      type: "BUNDLE",
      bundlePriceTaka: 2200,
      conditions: "One combo price per set of 1 kg mustard flower honey and 1 kg cow ghee.",
      targets: [
        { scope: "VARIANT", target: "mustard-honey/1 kg", quantity: 1 },
        { scope: "VARIANT", target: "cow-ghee/1 kg", quantity: 1 },
      ],
    },
    {
      key: "tea-winter",
      name: "Winter tea week",
      type: "PERCENT",
      percent: 8,
      startsInDays: 7,
      endsInDays: 14,
      targets: [{ scope: "CATEGORY", target: "tea" }],
    },
    {
      key: "eid-dryfruits",
      name: "Eid dry fruit special",
      type: "PERCENT",
      percent: 12,
      startsInDays: -40,
      endsInDays: -10,
      targets: [{ scope: "CATEGORY", target: "dryfruits" }],
    },
  ],
  zones: BANGLADESH_PRESET,
  faqs: [
    {
      title: "Do you deliver outside Dhaka?",
      content:
        "Yes, we deliver to all 64 districts. Outside Dhaka takes 2–5 days and costs ৳130 (free from ৳5,000).",
      alt: ["Dhakar baire delivery den?", "ঢাকার বাইরে ডেলিভারি দেন?", "Chittagong e pathaben?"],
    },
    {
      title: "Is cash on delivery available?",
      content:
        "Yes, cash on delivery is available everywhere we deliver. You can also pay by bKash or Nagad before dispatch.",
      alt: ["COD ache?", "ক্যাশ অন ডেলিভারি আছে?", "delivery te taka dibo?"],
    },
    {
      title: "Is your honey pure?",
      content:
        "Our honey is raw and unprocessed, collected directly from beekeepers. Each batch is checked for moisture before bottling.",
      alt: ["modhu ki khati?", "মধু কি খাঁটি?", "honey pure naki?"],
    },
    {
      title: "Why has my honey become solid?",
      content:
        "Raw honey crystallises in cold weather. It is still good. Put the jar in warm (not boiling) water to make it liquid again.",
      alt: ["modhu jome geche keno?", "মধু জমে গেছে কেন?", "honey crystal hoye geche"],
    },
    {
      title: "How long does delivery take inside Dhaka?",
      content:
        "Inside Dhaka city we deliver in 1–2 days. Orders placed before 2 pm usually go out the same day.",
      alt: ["Dhakay koto din lage?", "ঢাকায় কত দিনে পাব?", "kobe pabo?"],
    },
    {
      title: "Can I return a product?",
      content:
        "Yes. If a product arrives damaged or wrong, tell us within 3 days with a photo and we will replace it or refund you.",
      alt: ["return kora jabe?", "ফেরত দেওয়া যাবে?", "product kharap hole ki korbo?"],
    },
    {
      title: "Do you have a physical shop?",
      content:
        "We are online only for now. You can order through our website, Facebook page or WhatsApp.",
      alt: ["dokan ache?", "দোকান কোথায়?", "shop address ki?"],
    },
    {
      title: "How do I place an order?",
      content:
        "Add products to your cart on our website, or send us the product names and your address on WhatsApp. We confirm every order by phone.",
      alt: ["order korbo kivabe?", "কিভাবে অর্ডার করব?", "order dite chai"],
    },
    {
      title: "How should I store ghee?",
      content: "Keep the jar closed in a cool, dry place. No need to refrigerate. Use a dry spoon.",
      alt: ["ghee kivabe rakhbo?", "ঘি কিভাবে রাখব?", "ghee fridge e rakhte hobe?"],
    },
    {
      title: "Do you sell wholesale?",
      content:
        "We offer bulk discounts on honey (10% off 3+, 15% off 6+). For larger wholesale orders please call us.",
      alt: ["paikari den?", "পাইকারি দাম কত?", "bulk order"],
    },
    {
      title: "Is the date molasses available all year?",
      content:
        "Date molasses (patali and jhola gur) is made only in winter, roughly December to February. Stock is limited.",
      alt: ["khejur gur sob somoy pawa jay?", "খেজুরের গুড় কখন পাওয়া যায়?"],
    },
    {
      title: "Can I change my order after placing it?",
      content: "Yes, call or message us before the order is dispatched and we will update it.",
      alt: ["order change kora jabe?", "অর্ডার পরিবর্তন করা যাবে?"],
    },
  ],
  policies: [
    {
      type: "RETURN",
      title: "Returns & refunds",
      content:
        "If a product arrives damaged, leaking or different from what you ordered, contact us within 3 days of delivery with a photo.\n\nWe will send a replacement or refund the product price to your bKash/Nagad number within 5 working days.\n\nOpened food products cannot be returned for change of mind.",
    },
    {
      type: "DELIVERY",
      title: "Delivery",
      content:
        "Inside Dhaka: ৳70, 1–2 days, free from ৳3,000.\nDhaka suburbs (Gazipur, Narayanganj, Munshiganj, Manikganj, Narsingdi): ৳100, 2–3 days.\nRest of Bangladesh: ৳130, 2–5 days, free from ৳5,000.\n\nWe confirm every order by phone before dispatch.",
    },
    {
      type: "PAYMENT",
      title: "Payment",
      content:
        "Cash on delivery is available everywhere. You can also pay in advance by bKash or Nagad; we send the number when we confirm your order. We never ask for your PIN or OTP.",
    },
    {
      type: "HOW_TO_ORDER",
      title: "How to order",
      content:
        "Order on our website, or message us on WhatsApp or Facebook with the product names, sizes, your name, phone number and full address. We call to confirm within a few hours (9 am – 9 pm).",
    },
    {
      type: "ABOUT",
      title: "About Deshi Pantry",
      content:
        "Deshi Pantry is a small online grocery for traditional Bangladeshi foods: raw honey, ghee, cold-pressed oils, aromatic rice and spices, sourced directly from producers. (Demo store for ShelfTalk.)",
    },
  ],
};

export const GREEN_LEAF: StoreSpec = {
  key: "greenleaf",
  prefix: "gl",
  name: "Green Leaf Organics",
  phone: "01800-000000",
  whatsapp: null,
  categories: [
    { key: "staples", name: "Organic Staples" },
    { key: "oils", name: "Oils & Ghee" },
    { key: "honey", name: "Honey" },
  ],
  products: [
    {
      key: "organic-honey",
      name: "Organic Honey",
      category: "honey",
      aliases: ["modhu", "মধু", "honey"],
      variants: [
        ["500 g", 500, g, 350, 20],
        ["1 kg", 1, kg, 650, 10],
      ],
    },
    {
      key: "mustard-oil",
      name: "Organic Mustard Oil",
      category: "oils",
      aliases: ["sorishar tel", "সরিষার তেল"],
      variants: [["1 litre", 1, l, 320, 25]],
    },
    {
      key: "ghee",
      name: "Organic Ghee",
      category: "oils",
      aliases: ["ghee", "ঘি"],
      variants: [["500 g", 500, g, 850, 6]],
    },
    {
      key: "red-rice",
      name: "Organic Red Rice",
      category: "staples",
      aliases: ["lal chal", "লাল চাল"],
      variants: [["1 kg", 1, kg, 140, 30]],
    },
    {
      key: "brown-sugar",
      name: "Brown Sugar",
      category: "staples",
      aliases: ["lal chini", "লাল চিনি"],
      variants: [["1 kg", 1, kg, 180, 15]],
    },
    {
      key: "moringa",
      name: "Moringa Powder",
      category: "staples",
      aliases: ["sojne pata gura", "সজনে পাতা গুঁড়া"],
      variants: [["100 g", 100, g, 150, 0]],
    },
  ],
  offers: [
    {
      key: "honey-10",
      name: "Organic honey 10% off",
      type: "PERCENT",
      percent: 10,
      targets: [{ scope: "PRODUCT", target: "organic-honey" }],
    },
  ],
  zones: [
    {
      name: "Dhaka City",
      districts: ["dhaka"],
      chargeMinor: 6000,
      freeAboveMinor: 200000,
      minDays: 1,
      maxDays: 2,
      cod: true,
      isDefault: false,
    },
  ],
  faqs: [
    {
      title: "Do you deliver outside Dhaka?",
      content: "Not yet. We deliver only inside Dhaka city for now.",
      alt: ["Dhakar baire delivery den?", "ঢাকার বাইরে ডেলিভারি দেন?"],
    },
    {
      title: "Are your products certified organic?",
      content:
        "Our farmers follow organic practices; we visit every farm ourselves. (Demo store for ShelfTalk.)",
      alt: ["organic certified?", "অর্গানিক কি?"],
    },
    {
      title: "Is cash on delivery available?",
      content: "Yes, cash on delivery is available everywhere we deliver.",
      alt: ["COD ache?", "ক্যাশ অন ডেলিভারি আছে?"],
    },
  ],
  policies: [
    {
      type: "RETURN",
      title: "Returns",
      content:
        "Tell us within 2 days if something arrives damaged and we will replace it free of charge.",
    },
  ],
};

export const SEED_STORES = [DESHI_PANTRY, GREEN_LEAF];
