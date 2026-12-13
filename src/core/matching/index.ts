/**
 * Product and FAQ matching without AI.
 *
 * Products: every product word (name, aliases, brand) is normalised to a canonical form
 * ("modhu" → "honey"). A query's confidence for a product is the IDF-weighted share of the
 * query's product words that the product explains (exact = 1, typo = 0.85, prefix = 0.7).
 * Words no product uses still count (at most 70% of an unseen word's weight), so
 * "moringa powder" doesn't match turmeric powder.
 *
 *   ≥ 0.75  match       0.45–0.75  ask "did you mean…"       < 0.45  not found
 */
import type { SnapshotProduct, StoreSnapshot } from "@/core/snapshot";
import { isTypoOf, tokenize } from "@/core/text";
import { canonical, FILLER_WORDS } from "./lexicon";

export { canonical, FILLER_WORDS } from "./lexicon";

export const MATCH_THRESHOLD = 0.75;
export const SUGGEST_THRESHOLD = 0.45;
const UNSEEN_WORD_FACTOR = 0.7;

type ProductEntry = {
  product: SnapshotProduct;
  /** canonical word → field weight (name/alias 1, brand 0.3) */
  words: Map<string, number>;
  nameWords: string[];
};

export type ProductIndex = {
  entries: ProductEntry[];
  /** canonical word → number of products using it */
  df: Map<string, number>;
  vocabulary: string[];
  categories: { id: string; name: string; words: string[] }[];
};

/** Canonical words of a phrase, without filler and numbers. */
export function productWords(text: string): string[] {
  return tokenize(text)
    .filter((t) => !/^\d/.test(t))
    .map(canonical)
    .filter((t) => !FILLER_WORDS.has(t));
}

export function buildProductIndex(
  snapshot: Pick<StoreSnapshot, "products" | "categories">,
): ProductIndex {
  const df = new Map<string, number>();
  const entries = snapshot.products.map((product) => {
    const words = new Map<string, number>();
    const add = (text: string, weight: number) => {
      for (const w of productWords(text)) words.set(w, Math.max(words.get(w) ?? 0, weight));
    };
    add(product.name, 1);
    for (const alias of product.aliases) add(alias, 1);
    if (product.brand) add(product.brand, 0.3);
    for (const w of words.keys()) df.set(w, (df.get(w) ?? 0) + 1);
    return { product, words, nameWords: productWords(product.name) };
  });
  return {
    entries,
    df,
    vocabulary: [...df.keys()],
    categories: snapshot.categories.map((c) => ({ ...c, words: productWords(c.name) })),
  };
}

function idf(index: ProductIndex, df: number): number {
  const n = index.entries.length;
  return Math.log(1 + (n - df + 0.5) / (df + 0.5));
}

/** How well one query word matches one vocabulary word. */
function wordScore(query: string, word: string): number {
  if (query === word) return 1;
  if (isTypoOf(query, word)) return 0.85;
  if (query.length >= 3 && word.length >= 5 && word.startsWith(query)) return 0.7;
  return 0;
}

export type ProductCandidate = {
  product: SnapshotProduct;
  score: number;
  /** Share of the product's own name words the query mentions (tie-breaker). */
  specificity: number;
};

export type ProductMatch =
  | { kind: "single"; product: SnapshotProduct; candidates: ProductCandidate[] }
  | { kind: "multiple"; products: SnapshotProduct[]; candidates: ProductCandidate[] }
  | {
      kind: "category";
      category: { id: string; name: string };
      products: SnapshotProduct[];
      candidates: ProductCandidate[];
    }
  | { kind: "suggest"; products: SnapshotProduct[]; candidates: ProductCandidate[] }
  | { kind: "none"; candidates: ProductCandidate[] };

/**
 * Match query words (already stripped of sizes, quantities and districts) against products.
 * Returns null when the query has no product words at all.
 */
export function matchProducts(index: ProductIndex, words: readonly string[]): ProductMatch | null {
  const query = [...new Set(words)];
  if (query.length === 0) return null;
  // A new store: nothing can match yet.
  if (index.entries.length === 0) return { kind: "none", candidates: [] };

  const maxIdf = idf(index, 0);
  // Weight of each query word: rarer words identify products better.
  const unknown: string[] = [];
  const weights = query.map((q) => {
    let bestDf: number | null = null;
    for (const word of index.vocabulary) {
      if (wordScore(q, word) > 0) {
        const d = index.df.get(word)!;
        bestDf = bestDf === null ? d : Math.min(bestDf, d);
      }
    }
    if (bestDf === null) unknown.push(q);
    return bestDf === null ? maxIdf * UNSEEN_WORD_FACTOR : idf(index, bestDf);
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  const candidates: ProductCandidate[] = index.entries
    .map((entry) => {
      let got = 0;
      const hit = new Set<string>();
      query.forEach((q, i) => {
        let best = 0;
        let bestWord = "";
        for (const [word, fieldWeight] of entry.words) {
          const s = wordScore(q, word) * fieldWeight;
          if (s > best) {
            best = s;
            bestWord = word;
          }
        }
        if (best > 0) hit.add(bestWord);
        got += best * weights[i]!;
      });
      const nameHits = entry.nameWords.filter((w) => hit.has(w)).length;
      return {
        product: entry.product,
        score: totalWeight > 0 ? got / totalWeight : 0,
        specificity: entry.nameWords.length ? nameHits / entry.nameWords.length : 0,
      };
    })
    .filter((c) => c.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.specificity - a.specificity ||
        Number(b.product.featured) - Number(a.product.featured) ||
        a.product.name.localeCompare(b.product.name),
    );

  const top = candidates.slice(0, 8);
  const strong = candidates.filter((c) => c.score >= MATCH_THRESHOLD);

  if (strong.length > 0) {
    const [first, second] = strong;
    const clearWinner =
      !second ||
      first!.score - second.score >= 0.15 ||
      (first!.specificity === 1 && second.specificity < 1 && first!.score >= second.score);
    if (clearWinner) return { kind: "single", product: first!.product, candidates: top };
    const group = strong.filter((c) => c.score >= first!.score - 0.05);
    return { kind: "multiple", products: group.slice(0, 6).map((c) => c.product), candidates: top };
  }

  // A category name ("spices", "dry fruits") lists that category's products.
  const category = index.categories.find(
    (c) => c.words.length > 0 && query.every((q) => c.words.some((w) => wordScore(q, w) >= 0.85)),
  );
  if (category) {
    const products = index.entries
      .filter((e) => e.product.categoryId === category.id)
      .map((e) => e.product);
    if (products.length > 0)
      return { kind: "category", category, products: products.slice(0, 6), candidates: top };
  }

  const near = candidates.filter((c) => c.score >= SUGGEST_THRESHOLD);
  // "kalojira tel" in a store without it: half the words name nothing we sell, so it's
  // not a typo of the nearest product. Reported as not found (the engine still shows the closest).
  const mostlyUnknown = unknown.length > 0 && unknown.length >= query.length - unknown.length;
  if (near.length > 0 && !mostlyUnknown)
    return { kind: "suggest", products: near.slice(0, 3).map((c) => c.product), candidates: top };
  return { kind: "none", candidates: top };
}

// ─── FAQ and policy retrieval ───────────────────────────────────────────────

const FAQ_STOP = new Set(
  [
    "a",
    "an",
    "the",
    "is",
    "are",
    "do",
    "does",
    "you",
    "your",
    "i",
    "me",
    "my",
    "we",
    "to",
    "of",
    "for",
    "in",
    "on",
    "it",
    "can",
    "ki",
    "ke",
    "er",
    "r",
    "ta",
    "ti",
    "e",
    "o",
    "na",
    "কি",
    "কী",
    "এর",
    "please",
    "pls",
    "what",
    "how",
    "hi",
    "hello",
    "bhai",
    "vai",
    "apu",
  ].map(canonical),
);

function faqWords(text: string): string[] {
  return tokenize(text)
    .map(canonical)
    .filter((t) => !FAQ_STOP.has(t));
}

type FaqDoc = { id: string; title: string; content: string; questions: string[][] };

export type FaqIndex = { docs: FaqDoc[]; df: Map<string, number> };

export function buildFaqIndex(faqs: StoreSnapshot["faqs"]): FaqIndex {
  const df = new Map<string, number>();
  const docs = faqs.map((f) => {
    const questions = [f.title, ...f.altQuestions].map(faqWords).filter((q) => q.length > 0);
    for (const w of new Set(questions.flat())) df.set(w, (df.get(w) ?? 0) + 1);
    return { id: f.id, title: f.title, content: f.content, questions };
  });
  return { docs, df };
}

export type FaqCandidate = { id: string; title: string; content: string; score: number };

/**
 * Best FAQs for a question: IDF-weighted F1 overlap with the closest phrasing
 * (the question or one of its alternatives). 1 = same words.
 */
export function searchFaqs(index: FaqIndex, text: string): FaqCandidate[] {
  const query = [...new Set(faqWords(text))];
  if (query.length === 0) return [];
  const n = Math.max(index.docs.length, 1);
  const w = (word: string) =>
    Math.log(1 + (n - (index.df.get(word) ?? 0) + 0.5) / ((index.df.get(word) ?? 0) + 0.5));
  const sum = (words: readonly string[]) => words.reduce((a, x) => a + w(x), 0);
  const matches = (q: string, d: string) => q === d || isTypoOf(q, d);

  return index.docs
    .map((doc) => {
      let best = 0;
      for (const phrasing of doc.questions) {
        const unique = [...new Set(phrasing)];
        const common = query.filter((q) => unique.some((d) => matches(q, d)));
        if (common.length === 0) continue;
        const precision = sum(common) / sum(query);
        const recall = sum(unique.filter((d) => query.some((q) => matches(q, d)))) / sum(unique);
        best = Math.max(best, (2 * precision * recall) / (precision + recall));
      }
      return { id: doc.id, title: doc.title, content: doc.content, score: best };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}
