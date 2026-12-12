/**
 * Bangladesh's 64 districts grouped by its 8 divisions, with Bangla names and the
 * spellings customers actually type (old English names, Banglish, abbreviations).
 * Codes are stable identifiers stored in DeliveryZone.districts.
 */

export const DIVISIONS = [
  { code: "dhaka", en: "Dhaka", bn: "ঢাকা" },
  { code: "chattogram", en: "Chattogram", bn: "চট্টগ্রাম" },
  { code: "rajshahi", en: "Rajshahi", bn: "রাজশাহী" },
  { code: "khulna", en: "Khulna", bn: "খুলনা" },
  { code: "barishal", en: "Barishal", bn: "বরিশাল" },
  { code: "sylhet", en: "Sylhet", bn: "সিলেট" },
  { code: "rangpur", en: "Rangpur", bn: "রংপুর" },
  { code: "mymensingh", en: "Mymensingh", bn: "ময়মনসিংহ" },
] as const;

export type DivisionCode = (typeof DIVISIONS)[number]["code"];

export type District = {
  code: string;
  en: string;
  bn: string;
  division: DivisionCode;
  /** Other spellings (matched after normalisation). */
  aliases: readonly string[];
};

export const DISTRICTS: readonly District[] = [
  // Dhaka division (13)
  { code: "dhaka", en: "Dhaka", bn: "ঢাকা", division: "dhaka", aliases: ["dacca", "dhaka city"] },
  { code: "faridpur", en: "Faridpur", bn: "ফরিদপুর", division: "dhaka", aliases: [] },
  { code: "gazipur", en: "Gazipur", bn: "গাজীপুর", division: "dhaka", aliases: ["gajipur"] },
  { code: "gopalganj", en: "Gopalganj", bn: "গোপালগঞ্জ", division: "dhaka", aliases: [] },
  {
    code: "kishoreganj",
    en: "Kishoreganj",
    bn: "কিশোরগঞ্জ",
    division: "dhaka",
    aliases: ["kishorganj"],
  },
  { code: "madaripur", en: "Madaripur", bn: "মাদারীপুর", division: "dhaka", aliases: [] },
  { code: "manikganj", en: "Manikganj", bn: "মানিকগঞ্জ", division: "dhaka", aliases: [] },
  {
    code: "munshiganj",
    en: "Munshiganj",
    bn: "মুন্সীগঞ্জ",
    division: "dhaka",
    aliases: ["munshigonj", "bikrampur"],
  },
  {
    code: "narayanganj",
    en: "Narayanganj",
    bn: "নারায়ণগঞ্জ",
    division: "dhaka",
    aliases: ["narayangonj", "narayangang"],
  },
  {
    code: "narsingdi",
    en: "Narsingdi",
    bn: "নরসিংদী",
    division: "dhaka",
    aliases: ["narshingdi", "narsindi"],
  },
  { code: "rajbari", en: "Rajbari", bn: "রাজবাড়ী", division: "dhaka", aliases: [] },
  {
    code: "shariatpur",
    en: "Shariatpur",
    bn: "শরীয়তপুর",
    division: "dhaka",
    aliases: ["shoriatpur"],
  },
  { code: "tangail", en: "Tangail", bn: "টাঙ্গাইল", division: "dhaka", aliases: ["tangile"] },

  // Chattogram division (11)
  { code: "bandarban", en: "Bandarban", bn: "বান্দরবান", division: "chattogram", aliases: [] },
  {
    code: "brahmanbaria",
    en: "Brahmanbaria",
    bn: "ব্রাহ্মণবাড়িয়া",
    division: "chattogram",
    aliases: ["b baria", "bbaria", "brammonbaria"],
  },
  { code: "chandpur", en: "Chandpur", bn: "চাঁদপুর", division: "chattogram", aliases: [] },
  {
    code: "chattogram",
    en: "Chattogram",
    bn: "চট্টগ্রাম",
    division: "chattogram",
    aliases: ["chittagong", "ctg", "chottogram", "chatgaon"],
  },
  {
    code: "coxs-bazar",
    en: "Cox's Bazar",
    bn: "কক্সবাজার",
    division: "chattogram",
    aliases: ["coxs bazar", "cox bazar", "coxsbazar"],
  },
  {
    code: "cumilla",
    en: "Cumilla",
    bn: "কুমিল্লা",
    division: "chattogram",
    aliases: ["comilla", "kumilla"],
  },
  { code: "feni", en: "Feni", bn: "ফেনী", division: "chattogram", aliases: [] },
  {
    code: "khagrachhari",
    en: "Khagrachhari",
    bn: "খাগড়াছড়ি",
    division: "chattogram",
    aliases: ["khagrachari"],
  },
  {
    code: "lakshmipur",
    en: "Lakshmipur",
    bn: "লক্ষ্মীপুর",
    division: "chattogram",
    aliases: ["laxmipur", "lokkhipur"],
  },
  {
    code: "noakhali",
    en: "Noakhali",
    bn: "নোয়াখালী",
    division: "chattogram",
    aliases: ["noakhli"],
  },
  {
    code: "rangamati",
    en: "Rangamati",
    bn: "রাঙ্গামাটি",
    division: "chattogram",
    aliases: ["rangamatti"],
  },

  // Rajshahi division (8)
  { code: "bogura", en: "Bogura", bn: "বগুড়া", division: "rajshahi", aliases: ["bogra"] },
  {
    code: "chapai-nawabganj",
    en: "Chapai Nawabganj",
    bn: "চাঁপাইনবাবগঞ্জ",
    division: "rajshahi",
    aliases: ["chapainawabganj", "nawabganj", "chapai"],
  },
  {
    code: "joypurhat",
    en: "Joypurhat",
    bn: "জয়পুরহাট",
    division: "rajshahi",
    aliases: ["jaipurhat"],
  },
  {
    code: "naogaon",
    en: "Naogaon",
    bn: "নওগাঁ",
    division: "rajshahi",
    aliases: ["nogaon", "naogaun"],
  },
  { code: "natore", en: "Natore", bn: "নাটোর", division: "rajshahi", aliases: [] },
  { code: "pabna", en: "Pabna", bn: "পাবনা", division: "rajshahi", aliases: [] },
  { code: "rajshahi", en: "Rajshahi", bn: "রাজশাহী", division: "rajshahi", aliases: ["rajshai"] },
  { code: "sirajganj", en: "Sirajganj", bn: "সিরাজগঞ্জ", division: "rajshahi", aliases: [] },

  // Khulna division (10)
  { code: "bagerhat", en: "Bagerhat", bn: "বাগেরহাট", division: "khulna", aliases: [] },
  { code: "chuadanga", en: "Chuadanga", bn: "চুয়াডাঙ্গা", division: "khulna", aliases: [] },
  {
    code: "jashore",
    en: "Jashore",
    bn: "যশোর",
    division: "khulna",
    aliases: ["jessore", "josher", "jessor"],
  },
  {
    code: "jhenaidah",
    en: "Jhenaidah",
    bn: "ঝিনাইদহ",
    division: "khulna",
    aliases: ["jhenaidaha", "jhinaidah"],
  },
  { code: "khulna", en: "Khulna", bn: "খুলনা", division: "khulna", aliases: [] },
  { code: "kushtia", en: "Kushtia", bn: "কুষ্টিয়া", division: "khulna", aliases: ["kustia"] },
  { code: "magura", en: "Magura", bn: "মাগুরা", division: "khulna", aliases: [] },
  { code: "meherpur", en: "Meherpur", bn: "মেহেরপুর", division: "khulna", aliases: [] },
  { code: "narail", en: "Narail", bn: "নড়াইল", division: "khulna", aliases: [] },
  { code: "satkhira", en: "Satkhira", bn: "সাতক্ষীরা", division: "khulna", aliases: ["shatkhira"] },

  // Barishal division (6)
  { code: "barguna", en: "Barguna", bn: "বরগুনা", division: "barishal", aliases: [] },
  { code: "barishal", en: "Barishal", bn: "বরিশাল", division: "barishal", aliases: ["barisal"] },
  { code: "bhola", en: "Bhola", bn: "ভোলা", division: "barishal", aliases: [] },
  {
    code: "jhalokathi",
    en: "Jhalokathi",
    bn: "ঝালকাঠি",
    division: "barishal",
    aliases: ["jhalakathi", "jhalokati"],
  },
  { code: "patuakhali", en: "Patuakhali", bn: "পটুয়াখালী", division: "barishal", aliases: [] },
  { code: "pirojpur", en: "Pirojpur", bn: "পিরোজপুর", division: "barishal", aliases: [] },

  // Sylhet division (4)
  { code: "habiganj", en: "Habiganj", bn: "হবিগঞ্জ", division: "sylhet", aliases: [] },
  {
    code: "moulvibazar",
    en: "Moulvibazar",
    bn: "মৌলভীবাজার",
    division: "sylhet",
    aliases: ["maulvibazar", "moulvi bazar", "moulovibazar"],
  },
  { code: "sunamganj", en: "Sunamganj", bn: "সুনামগঞ্জ", division: "sylhet", aliases: [] },
  { code: "sylhet", en: "Sylhet", bn: "সিলেট", division: "sylhet", aliases: ["silet", "sylet"] },

  // Rangpur division (8)
  { code: "dinajpur", en: "Dinajpur", bn: "দিনাজপুর", division: "rangpur", aliases: [] },
  { code: "gaibandha", en: "Gaibandha", bn: "গাইবান্ধা", division: "rangpur", aliases: [] },
  { code: "kurigram", en: "Kurigram", bn: "কুড়িগ্রাম", division: "rangpur", aliases: [] },
  { code: "lalmonirhat", en: "Lalmonirhat", bn: "লালমনিরহাট", division: "rangpur", aliases: [] },
  { code: "nilphamari", en: "Nilphamari", bn: "নীলফামারী", division: "rangpur", aliases: [] },
  {
    code: "panchagarh",
    en: "Panchagarh",
    bn: "পঞ্চগড়",
    division: "rangpur",
    aliases: ["panchagar", "ponchogor"],
  },
  { code: "rangpur", en: "Rangpur", bn: "রংপুর", division: "rangpur", aliases: ["rongpur"] },
  {
    code: "thakurgaon",
    en: "Thakurgaon",
    bn: "ঠাকুরগাঁও",
    division: "rangpur",
    aliases: ["thakurgao"],
  },

  // Mymensingh division (4)
  { code: "jamalpur", en: "Jamalpur", bn: "জামালপুর", division: "mymensingh", aliases: [] },
  {
    code: "mymensingh",
    en: "Mymensingh",
    bn: "ময়মনসিংহ",
    division: "mymensingh",
    aliases: ["mymensing", "moymonsingh"],
  },
  {
    code: "netrokona",
    en: "Netrokona",
    bn: "নেত্রকোণা",
    division: "mymensingh",
    aliases: ["netrakona"],
  },
  { code: "sherpur", en: "Sherpur", bn: "শেরপুর", division: "mymensingh", aliases: [] },
];
