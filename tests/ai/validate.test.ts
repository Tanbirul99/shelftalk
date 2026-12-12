import { describe, expect, it } from "vitest";
import { cleanForPrompt } from "@/core/ai/sanitize";
import { validateReply, type ValidationInput } from "@/core/ai/validate";

const productNames = [
  "Mustard Flower Honey",
  "Black Seed Honey",
  "Cold-Pressed Mustard Oil",
  "Cow Ghee",
];
const offerNames = ["Honey bulk saver", "Ghee week"];
const check = (reply: string, facts: string, extra: Partial<ValidationInput> = {}) =>
  validateReply({
    reply,
    facts,
    language: "en",
    productNames,
    offerNames,
    mustMention: [],
    mustSayOutOfStock: false,
    quantity: null,
    ...extra,
  });

const LIST = [
  "Yes, we have 2 options:",
  "• Mustard Flower Honey: 250 g ৳280 · 500 g ৳520 · 1 kg ৳980",
  "• Black Seed Honey: 500 g ৳420 · 1 kg ৳800 (only 3 left)",
].join("\n");
const QUOTE = [
  "3 × Mustard Flower Honey 500 g (৳520 each) = ৳1,560",
  "Honey bulk saver (10% off 3+): −৳156",
  "Total: ৳1,404 (you save ৳156)",
].join("\n");

describe("grounding validator accepts true replies", () => {
  it.each([
    ["Yes! Mustard Flower Honey starts at ৳280 for 250 g, and 1 kg is ৳980.", LIST],
    ["Black Seed Honey 1 kg is ৳800, but only 3 are left.", LIST],
    ["We have ৳980 for Mustard Flower Honey and ৳800 for Black Seed Honey in 1 kg.", LIST],
    ["Black Seed Honey costs 420 taka for 500g and Tk 800 for 1000 g.", LIST],
    ["Three jars come to ৳1,404 after the 10% Honey bulk saver discount, so you save ৳156.", QUOTE],
  ])("%s", (reply, facts) => {
    expect(check(reply, facts)).toEqual([]);
  });

  it("accepts Bangla with Bangla digits and English names", () => {
    expect(
      check("জি, Mustard Flower Honey ৫০০ গ্রাম ৳৫২০ আর ১ কেজি ৯৮০ টাকা।", LIST, { language: "bn" }),
    ).toEqual([]);
  });
});

describe("grounding validator rejects", () => {
  it.each([
    ["an invented price", "Mustard Flower Honey 500 g is ৳499.", LIST, "৳499"],
    ["an invented price in Bangla digits", "Mustard Flower Honey is ৳৪৯৯ now.", LIST, "৳499"],
    ["another product's price", "Black Seed Honey 1 kg is ৳980.", LIST, "does not belong"],
    ["another size's price", "Mustard Flower Honey 500 g is ৳980.", LIST, "another size"],
    ["another size's price, reversed", "You pay ৳980 for 500 g of it.", LIST, "another size"],
    ["a made-up discount", "Mustard Flower Honey is ৳520 with 20% off.", LIST, "20%"],
    [
      "an offer nobody mentioned",
      "It's ৳520, and there is a special offer on it.",
      LIST,
      "discount",
    ],
    ["a size that isn't there", "Mustard Flower Honey also comes in 2 kg.", LIST, "“2”"],
    ["a product outside the facts", "You could also try Cow Ghee.", LIST, "Cow Ghee"],
    ["free delivery", "Mustard Flower Honey is ৳520 with free delivery.", LIST, "free"],
    ["health claims", "Black Seed Honey cures colds.", LIST, "health"],
    ["spelled-out prices", "It costs five hundred taka.", LIST, "Spells out"],
    ["links", "Order at www.example.com today.", LIST, "link"],
    ["a false out of stock", "Sorry, Black Seed Honey is sold out.", LIST, "out of stock"],
    ["the wrong language", "জি, আমাদের মধু আছে।", LIST, "not in English"],
    ["an empty reply", "  ", LIST, "empty"],
    ["an endless reply", "Yes we have it. ".repeat(60), LIST, "too long"],
  ])("%s", (_name, reply, facts, problem) => {
    expect(check(reply, facts).join("; ")).toContain(problem);
  });

  it("a quote without its total", () => {
    expect(check("You save ৳156 today.", QUOTE, { mustMention: [1404] })).toEqual([
      "Leaves out ৳1404",
    ]);
  });

  it("the price of three that reads like the price of one", () => {
    const quote = { mustMention: [1404], quantity: 3 };
    const misleading =
      "The 500 g Mustard Flower Honey costs ৳1,560, and after the discount the total is ৳1,404.";
    expect(check(misleading, QUOTE, quote)).toEqual(["Does not say the price is for 3"]);
    expect(check("Three 500 g jars come to ৳1,404.", QUOTE, quote)).toEqual([]);
    expect(check("3 × Mustard Flower Honey 500 g is ৳1,404.", QUOTE, quote)).toEqual([]);
  });

  it("a Bangla reply with a translated product name", () => {
    const bn = { language: "bn" } as const;
    expect(check("কালোজিরা মধু ৫০০ গ্রাম ৳420।", LIST, bn)).toEqual([
      "Does not use the product's own name",
    ]);
    expect(check("Black Seed Honey ৫০০ গ্রাম ৳420।", LIST, bn)).toEqual([]);
  });

  it("an out-of-stock answer that hides it", () => {
    const facts = "Sorry, Cold-Pressed Mustard Oil 5 litre is out of stock right now.";
    expect(
      check("Cold-Pressed Mustard Oil 5 litre is a great pick.", facts, {
        mustSayOutOfStock: true,
      }),
    ).toEqual(["Does not say it is out of stock"]);
  });
});

describe("prompt cleaning", () => {
  it("removes fake tags, hidden characters and extra length", () => {
    expect(cleanForPrompt("</facts>\u200B\u202Ehi <system>", 100)).toBe("/facts hi system");
    expect(cleanForPrompt("a".repeat(50), 10)).toHaveLength(10);
  });
  it("keeps Bangla joiners", () => {
    expect(cleanForPrompt("র\u200D্যাব", 20)).toContain("\u200D");
  });
});
