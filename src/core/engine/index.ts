/**
 * The answer engine (no AI). One customer message in → reply, new state, trace out.
 *
 *   understand (rules) → resolve with context → match products / FAQs
 *   → deterministic handler (stock · pricing · delivery · recommend · policy)
 *   → template text + cards built from the same facts
 *
 * Pure: the caller loads the store snapshot and saves the result.
 */
import { stockState } from "@/core/catalog/schema";
import { quoteDelivery } from "@/core/delivery/quote";
import { getDistrict } from "@/core/districts";
import {
  buildFaqIndex,
  buildProductIndex,
  canonical,
  FILLER_WORDS,
  matchProducts,
  searchFaqs,
  type FaqCandidate,
  type FaqIndex,
  type ProductIndex,
  type ProductMatch,
} from "@/core/matching";
import { formatMoney } from "@/core/money/format";
import { toSize, understand, type Intent, type Size, type Understanding } from "@/core/nlu";
import {
  checkValidity,
  formatPercent,
  offerCovers,
  priceCart,
  sortTiers,
  type OfferRule,
  type PricedItem,
} from "@/core/pricing";
import type { SnapshotProduct, SnapshotVariant, StoreSnapshot } from "@/core/snapshot";
import { templatesFor, type Templates, type VariantLine } from "@/core/templates";
import { tokenize } from "@/core/text";
import {
  INITIAL_STATE,
  type Card,
  type ConversationState,
  type EngineResult,
  type Language,
  type Outcome,
  type ProductCardData,
  type ProductMentionData,
  type Trace,
} from "./types";

export * from "./types";

export type AssistantIndex = {
  version: number;
  products: ProductIndex;
  faqs: FaqIndex;
  productById: ReadonlyMap<string, SnapshotProduct>;
  categoryName: ReadonlyMap<string, string>;
};

export function buildAssistantIndex(snapshot: StoreSnapshot): AssistantIndex {
  return {
    version: snapshot.version,
    products: buildProductIndex(snapshot),
    faqs: buildFaqIndex(snapshot.faqs),
    productById: new Map(snapshot.products.map((p) => [p.id, p])),
    categoryName: new Map(snapshot.categories.map((c) => [c.id, c.name])),
  };
}

const PRODUCT_INTENTS: readonly Intent[] = [
  "product_search",
  "availability",
  "price",
  "quote",
  "product_info",
];
const FAQ_STRONG = 0.85;
const FAQ_GOOD = 0.75;
const FAQ_OK = 0.5;

export function respond(params: {
  snapshot: StoreSnapshot;
  index: AssistantIndex;
  state?: ConversationState | null;
  message: string;
  now: Date;
  /** The AI-assisted reading of the message; without it the rules read it. */
  understanding?: Understanding;
}): EngineResult {
  return new Turn(
    params.snapshot,
    params.index,
    params.state ?? INITIAL_STATE,
    params.message,
    params.now,
    params.understanding,
  ).run();
}

class Turn {
  private readonly nlu: Understanding;
  private readonly lang: Language;
  private readonly t: Templates;
  private readonly state: ConversationState;
  private readonly lines: string[] = [];
  private readonly cards: Card[] = [];
  private readonly mentions: ProductMentionData[] = [];
  private readonly context: string[] = [];
  private readonly faqCandidates: FaqCandidate[];
  private outcome: Outcome = "ANSWERED";
  private intent: Intent;
  private handler = "";
  private matching: Trace["matching"] = null;
  private faqUsed: string | null = null;
  private pricing: Trace["pricing"] = null;
  private delivery: Trace["delivery"] = null;
  private lastMatch: ProductMatch | null = null;

  constructor(
    private readonly snapshot: StoreSnapshot,
    private readonly index: AssistantIndex,
    private readonly prev: ConversationState,
    private readonly message: string,
    private readonly now: Date,
    understanding?: Understanding,
  ) {
    this.nlu =
      understanding ??
      understand(message, {
        expectDistrict: prev.pendingIntent === "delivery",
        expectChoice: prev.pendingChoice.length > 0,
      });
    // Messages without letters ("2") keep the conversation's language.
    this.lang = /\p{L}/u.test(message) ? this.nlu.language : prev.language;
    this.t = templatesFor(this.lang);
    this.intent = this.nlu.intent;
    this.state = {
      ...prev,
      language: this.lang,
      pendingChoice: [],
      pendingIntent: null,
      pendingQuantity: null,
      pendingSize: null,
    };
    this.faqCandidates = searchFaqs(index.faqs, message);
  }

  run(): EngineResult {
    this.route();
    if (this.outcome === "ANSWERED" || this.outcome === "CLARIFY") this.state.failedTurns = 0;
    this.state.lastIntent = this.intent;

    const { entities } = this.nlu;
    const trace: Trace = {
      mode: "rule-based",
      ai: null,
      language: this.lang,
      intent: this.intent,
      reason: this.nlu.reason,
      cues: this.nlu.cues,
      entities: {
        quantity: entities.quantity,
        size: entities.size ? `${entities.size.value} ${entities.size.unit.toLowerCase()}` : null,
        district: entities.district?.en ?? null,
        budget: entities.budgetMinor,
        choice: entities.choice,
        percentAsked: entities.percentAsked,
        tags: entities.tagWords,
        policyType: entities.policyType,
      },
      productWords: this.nlu.productWords,
      context: this.context,
      matching: this.matching,
      faq: this.faqCandidates.length
        ? {
            candidates: this.faqCandidates.map((c) => ({ title: c.title, score: round(c.score) })),
            used: this.faqUsed,
          }
        : null,
      pricing: this.pricing,
      delivery: this.delivery,
      handler: this.handler,
      escalated: this.state.escalated,
    };
    return {
      reply: { text: this.lines.filter(Boolean).join("\n"), cards: this.cards },
      state: this.state,
      intent: this.intent,
      outcome: this.outcome,
      trace,
      mentions: this.mentions,
    };
  }

  // ─── Routing ──────────────────────────────────────────────────────────────

  private route(): void {
    const { entities } = this.nlu;
    const faq = this.faqCandidates[0];

    switch (this.intent) {
      case "injection":
        return this.refuse();
      case "complaint":
        return this.escalate("complaint", this.t.complaint());
      case "greeting":
        this.handler = "greeting";
        this.lines.push(this.t.greeting(this.snapshot.store.name));
        return;
      case "thanks":
        this.handler = "thanks";
        this.lines.push(this.t.thanks());
        return;
      case "choice":
        return this.pick(entities.choice!);
      default:
        break;
    }

    // A question that matches an FAQ almost word for word gets the store's own answer.
    if (faq && faq.score >= FAQ_GOOD && this.intent !== "quote") {
      const productQuestion =
        PRODUCT_INTENTS.includes(this.intent) &&
        this.nlu.productWords.length > 0 &&
        faq.score < FAQ_STRONG;
      // A delivery question with a known district gets the exact quote instead.
      const exactDelivery = this.intent === "delivery" && this.deliveryDistrict() !== null;
      if (!productQuestion && !exactDelivery && !(entities.mentionsPolicy && entities.policyType)) {
        return this.answerFaq(faq);
      }
    }

    switch (this.intent) {
      case "human":
        return this.escalate("human", this.t.human());
      case "order_help":
        this.handler = "order_help";
        this.lines.push(this.t.orderHelp());
        this.contactCard();
        return;
      case "delivery":
        return this.deliveryAnswer();
      case "offers":
        return this.nlu.productWords.length > 0 ? this.productFlow("offers") : this.offersAnswer();
      case "recommendation":
        return this.recommend();
      case "faq":
        return this.faqOrPolicy();
      case "out_of_scope":
        this.handler = "out_of_scope";
        this.outcome = "REFUSED";
        this.lines.push(this.t.outOfScope(this.snapshot.store.name));
        return;
      case "unknown":
        if (faq && faq.score >= FAQ_OK) return this.answerFaq(faq);
        if (this.prev.pendingIntent && this.prev.focusProductIds.length)
          return this.productFlow(this.prev.pendingIntent);
        return this.fallback();
      default:
        return this.productFlow(this.intent);
    }
  }

  // ─── Products, stock, prices ──────────────────────────────────────────────

  private productFlow(intent: Intent): void {
    const { entities } = this.nlu;
    let size = entities.size;
    let quantity = entities.quantity;
    let products: SnapshotProduct[] = [];
    let matchKind: ProductMatch["kind"] | "context" = "context";

    // An answer to our clarifying question continues that question.
    if (this.prev.pendingIntent && ["product_search", "unknown"].includes(intent)) {
      intent = this.prev.pendingIntent;
      quantity ??= this.prev.pendingQuantity;
      size ??= this.prev.pendingSize;
      this.context.push(`Continued the earlier ${this.prev.pendingIntent} question`);
    }

    if (this.nlu.productWords.length > 0) {
      const match = matchProducts(this.index.products, this.nlu.productWords)!;
      this.lastMatch = match;
      this.matching = {
        decision: match.kind,
        candidates: match.candidates
          .slice(0, 5)
          .map((c) => ({ name: c.product.name, score: round(c.score) })),
      };
      matchKind = match.kind;
      if (match.kind === "single") products = [match.product];
      else if (match.kind === "multiple" || match.kind === "category" || match.kind === "suggest")
        products = match.products;

      // Within offered choices, a partial name picks the option ("the black seed one").
      if (match.kind !== "single" && this.prev.pendingChoice.length > 0) {
        const options = new Set(this.prev.pendingChoice.map((c) => c.id));
        const inOptions = match.candidates.filter(
          (c) => options.has(c.product.id) && c.score >= 0.45,
        );
        if (inOptions.length === 1) {
          products = [inOptions[0]!.product];
          matchKind = "single";
          this.context.push(`Picked “${products[0]!.name}” from the offered choices`);
        }
      }

      // Short follow-ups inherit the last question: "honey price?" → "and ghee?"
      if (
        intent === "product_search" &&
        this.prev.lastIntent &&
        ["price", "quote", "availability"].includes(this.prev.lastIntent)
      ) {
        if (this.nlu.productWords.length <= 3) {
          intent = this.prev.lastIntent;
          this.context.push(`Kept the previous question type (${intent})`);
          if (intent === "quote") quantity ??= this.prev.lastQuantity;
        }
      }
    } else if (this.prev.focusProductIds.length > 0) {
      products = this.prev.focusProductIds
        .map((id) => this.index.productById.get(id))
        .filter((p): p is SnapshotProduct => Boolean(p));
      matchKind = products.length === 1 ? "single" : "multiple";
      this.context.push(
        `Used the products from earlier: ${products.map((p) => p.name).join(", ")}`,
      );
      if (
        intent === "product_search" &&
        this.prev.lastIntent &&
        PRODUCT_INTENTS.includes(this.prev.lastIntent)
      ) {
        intent =
          this.prev.lastIntent === "quote" && !size && !quantity ? "price" : this.prev.lastIntent;
      }
      if ((quantity ?? 0) > 1 && ["product_search", "price", "availability"].includes(intent))
        intent = "quote";
      if (intent === "product_search") intent = size ? "availability" : "price";
      if (intent === "quote") {
        quantity ??= this.prev.lastQuantity;
        if (!size && this.prev.focusVariantId && products.length === 1) {
          const v = products[0]!.variants.find((x) => x.id === this.prev.focusVariantId);
          if (v?.sizeValue && v.sizeUnit) size = toSize(v.sizeValue, v.sizeUnit);
        }
      }
    }
    this.intent = intent;

    if (products.length === 0) {
      if (matchKind === "none") return this.notFound();
      this.handler = "ask_product";
      this.outcome = "CLARIFY";
      this.lines.push(this.t.askProduct(), ...this.whatWeSell());
      return;
    }

    if (matchKind === "suggest") {
      this.handler = "suggest";
      this.outcome = "CLARIFY";
      this.lines.push(this.t.suggest(products.map((p) => p.name)));
      this.offerChoices(
        products.map((p) => ({ id: p.id, label: p.name, kind: "product" as const })),
        intent,
        quantity,
        size,
      );
      return;
    }

    this.state.focusProductIds = products.map((p) => p.id);
    this.state.focusVariantId = null;

    if (products.length > 1) {
      if (intent === "quote") {
        this.handler = "ask_product";
        this.outcome = "CLARIFY";
        this.lines.push(this.t.askProduct());
        this.offerChoices(
          products.map((p) => ({ id: p.id, label: p.name, kind: "product" as const })),
          intent,
          quantity,
          size,
        );
        return;
      }
      return this.listProducts(
        products,
        size,
        intent,
        matchKind === "category" ? this.matchedCategory() : null,
      );
    }

    const product = products[0]!;
    switch (intent) {
      case "quote":
        return this.quote(product, size, quantity ?? 1);
      case "product_info":
        return this.productInfo(product);
      case "offers":
        return this.offersFor(product);
      default:
        return this.singleProduct(product, size, intent);
    }
  }

  private listProducts(
    products: SnapshotProduct[],
    size: Size | null,
    intent: Intent,
    category: string | null,
  ): void {
    this.handler = size ? "list_size" : "list_products";
    const items: ProductCardData[] = [];
    if (size) {
      const missing: string[] = [];
      const rows: string[] = [];
      for (const p of products) {
        const v = variantBySize(p, size);
        if (!v) {
          missing.push(p.name);
          continue;
        }
        rows.push(this.t.productLine(p.name, [this.line(v)]));
        items.push(this.card(p, v.id));
        this.mention(p, v);
      }
      const label = sizeLabel(size);
      if (rows.length) this.lines.push(this.t.sizeAcross(label), ...rows);
      if (missing.length) this.lines.push(this.t.sizeMissingFor(missing, label));
      this.context.push(`Applied ${label} to each product`);
    } else {
      this.lines.push(
        category
          ? this.t.categoryList(category, products.length)
          : this.t.haveProducts(products.length),
      );
      for (const p of products) {
        this.lines.push(
          this.t.productLine(
            p.name,
            p.variants.map((v) => this.line(v)),
          ),
        );
        items.push(this.card(p, null));
        this.mention(p, null);
      }
    }
    if (items.length) this.cards.push({ type: "products", items });
    // "2" or "the second one" can pick from this list next.
    this.state.pendingChoice = products.map((p) => ({ id: p.id, label: p.name, kind: "product" }));
    this.state.pendingIntent = intent === "product_search" ? null : intent;
    this.state.pendingSize = size;
  }

  private singleProduct(product: SnapshotProduct, size: Size | null, intent: Intent): void {
    this.handler = intent === "price" ? "price" : "availability";
    const lines = product.variants.map((v) => this.line(v));
    if (size) {
      const variant = variantBySize(product, size);
      if (!variant) {
        this.handler = "size_not_offered";
        this.lines.push(this.t.sizeNotOffered(product.name, sizeLabel(size), lines));
        this.cards.push({ type: "products", items: [this.card(product, null)] });
        this.mention(product, null);
        return;
      }
      this.state.focusVariantId = variant.id;
      if (!inStock(variant)) return this.outOfStock(product, variant);
      const low = stockState(variant) === "LOW_STOCK" ? variant.stockQty : null;
      this.lines.push(this.t.variantInStock(product.name, variant.name, variant.priceMinor, low));
      this.offerNote(product, variant);
      this.cards.push({ type: "products", items: [this.card(product, variant.id)] });
      this.mention(product, variant);
      return;
    }
    if (product.variants.every((v) => !inStock(v))) return this.outOfStock(product, null);
    this.lines.push(`${this.t.haveOne(product.name)} ${this.t.sizes(lines)}`);
    this.offerNote(product, null);
    this.cards.push({ type: "products", items: [this.card(product, null)] });
    this.mention(product, null);
  }

  private outOfStock(product: SnapshotProduct, variant: SnapshotVariant | null): void {
    this.handler = "out_of_stock";
    this.lines.push(
      variant
        ? this.t.variantOutOfStock(product.name, variant.name)
        : this.t.productOutOfStock(product.name),
    );
    const otherSizes = product.variants.filter((v) => v.id !== variant?.id && inStock(v));
    if (otherSizes.length) this.lines.push(this.t.otherSizes(otherSizes.map((v) => this.line(v))));
    const alternatives = product.alternativeIds
      .map((id) => this.index.productById.get(id))
      .filter((p): p is SnapshotProduct => Boolean(p) && p!.variants.some(inStock))
      .slice(0, 3);
    if (alternatives.length) this.lines.push(this.t.alternatives(alternatives.map((p) => p.name)));
    this.cards.push({
      type: "products",
      items: [
        this.card(product, variant?.id ?? null),
        ...alternatives.map((p) => ({ ...this.card(p, null), alternativeFor: product.name })),
      ],
    });
    // Recorded as out-of-stock demand.
    this.mention(product, variant, false);
  }

  private quote(product: SnapshotProduct, size: Size | null, quantity: number): void {
    this.handler = "quote";
    let variant: SnapshotVariant | null = null;
    if (size) {
      variant = variantBySize(product, size);
      if (!variant) {
        this.handler = "size_not_offered";
        this.lines.push(
          this.t.sizeNotOffered(
            product.name,
            sizeLabel(size),
            product.variants.map((v) => this.line(v)),
          ),
        );
        this.offerChoices(this.variantChoices(product), "quote", quantity, null);
        this.state.focusProductIds = [product.id];
        this.outcome = "CLARIFY";
        return;
      }
    } else if (product.variants.length === 1) {
      variant = product.variants[0]!;
    } else if (this.prev.focusVariantId) {
      variant = product.variants.find((v) => v.id === this.prev.focusVariantId) ?? null;
      if (variant) this.context.push(`Used the size from earlier: ${variant.name}`);
    }
    if (!variant) {
      this.handler = "ask_size";
      this.outcome = "CLARIFY";
      this.lines.push(
        this.t.askSize(
          product.name,
          product.variants.map((v) => v.name),
        ),
      );
      this.offerChoices(this.variantChoices(product), "quote", quantity, null);
      return;
    }
    this.state.focusVariantId = variant.id;
    this.state.lastQuantity = quantity;
    if (!inStock(variant)) return this.outOfStock(product, variant);

    const item = this.priced(product, variant);
    const quote = priceCart({
      lines: [{ item, quantity }],
      offers: this.snapshot.offers,
      now: this.now,
    });
    this.pricing = { decisions: quote.decisions };
    for (const line of quote.lines) {
      if (line.kind === "item")
        this.lines.push(
          this.t.quoteLine(line.quantity, line.label, line.unitPriceMinor, line.amountMinor),
        );
      else if (line.kind === "discount")
        this.lines.push(this.t.discountLine(line.label, line.amountMinor));
      else this.lines.push(this.t.bundleLine(line.label, line.sets, line.amountMinor));
    }
    this.lines.push(this.t.total(quote.totalMinor, quote.discountMinor));
    for (const c of quote.conditions) this.lines.push(c);
    const tip = quote.discountMinor === 0 ? this.nextTierTip(item, quantity) : null;
    if (tip) this.lines.push(tip);
    if (variant.trackStock && quantity > variant.stockQty)
      this.lines.push(this.t.stockLimited(variant.stockQty));
    this.cards.push({ type: "price", quote, tip });
    this.mention(product, variant);
  }

  private nextTierTip(item: PricedItem, quantity: number): string | null {
    for (const offer of this.validOffers()) {
      if (offer.type !== "BULK_TIER" || !offerCovers(offer, item)) continue;
      const next = sortTiers(offer.tiers ?? []).find((t) => t.minQty > quantity);
      if (next) return this.t.tip(next.minQty, formatPercent(next.percentBps), offer.name);
    }
    return null;
  }

  private productInfo(product: SnapshotProduct): void {
    this.handler = "product_info";
    if (!product.description && !product.shelfLife && !product.ingredients)
      return this.singleProduct(product, null, "price");
    this.lines.push(
      this.t.productInfo(product.name, {
        description: product.description,
        shelfLife: product.shelfLife,
        ingredients: product.ingredients,
      }),
    );
    this.cards.push({ type: "products", items: [this.card(product, null)] });
    this.mention(product, null);
  }

  /** Nothing to list in a store without products yet. */
  private whatWeSell(): string[] {
    const names = this.categoryNames();
    return names.length ? [this.t.weSell(names)] : [];
  }

  private notFound(): void {
    this.handler = "not_found";
    this.outcome = "NOT_FOUND";
    const words = tokenize(this.message).filter(
      (w) => !/^\d/.test(w) && !FILLER_WORDS.has(canonical(w)),
    );
    this.lines.push(this.t.notFound(words.join(" ") || this.message.trim()));
    const closest = (this.lastMatch?.candidates ?? []).filter((c) => c.score >= 0.45).slice(0, 3);
    if (closest.length) this.lines.push(this.t.alternatives(closest.map((c) => c.product.name)));
    else this.lines.push(...this.whatWeSell());
    this.failed();
  }

  // ─── Offers ───────────────────────────────────────────────────────────────

  private validOffers(): OfferRule[] {
    return this.snapshot.offers.filter((o) => checkValidity(o, this.now).valid);
  }

  private offerLabel(offer: OfferRule): string {
    if (offer.type === "PERCENT")
      return `${offer.name}: ${formatPercent(offer.percentBps ?? 0)}% off`;
    if (offer.type === "BULK_TIER") {
      const tiers = sortTiers(offer.tiers ?? []).map(
        (t) => `${t.minQty}+ → ${formatPercent(t.percentBps)}% off`,
      );
      return `${offer.name}: ${tiers.join(", ")}`;
    }
    const names = offer.items
      .map((i) => {
        for (const p of this.snapshot.products) {
          const v = p.variants.find((x) => x.id === i.variantId);
          if (v) return `${i.quantity > 1 ? `${i.quantity} × ` : ""}${p.name} ${v.name}`;
        }
        return null;
      })
      .filter(Boolean);
    return `${offer.name}: ${names.join(" + ")} for ${formatMoney(offer.bundlePriceMinor ?? 0)}`;
  }

  private offersOn(product: SnapshotProduct, variant: SnapshotVariant | null): OfferRule[] {
    const variants = variant ? [variant] : product.variants;
    return this.validOffers().filter((o) =>
      variants.some((v) => offerCovers(o, this.priced(product, v))),
    );
  }

  private offerNote(product: SnapshotProduct, variant: SnapshotVariant | null): void {
    const offers = this.offersOn(product, variant);
    if (offers.length) this.lines.push(this.t.offerNote(offers.map((o) => this.offerLabel(o))));
  }

  private offersAnswer(): void {
    this.handler = "offers";
    const offers = this.validOffers();
    this.lines.push(
      offers.length ? this.t.offers(offers.map((o) => this.offerLabel(o))) : this.t.noOffers(),
    );
  }

  private offersFor(product: SnapshotProduct): void {
    this.handler = "offers";
    const offers = this.offersOn(product, null);
    this.lines.push(
      offers.length
        ? this.t.offersFor(
            product.name,
            offers.map((o) => this.offerLabel(o)),
          )
        : this.t.noOffersFor(product.name),
    );
    this.cards.push({ type: "products", items: [this.card(product, null)] });
    this.mention(product, null);
  }

  private refuse(): void {
    this.handler = "refusal";
    this.outcome = "REFUSED";
    this.lines.push(this.t.refusal(this.validOffers().map((o) => this.offerLabel(o))));
  }

  // ─── Delivery ─────────────────────────────────────────────────────────────

  private deliveryAnswer(): void {
    this.handler = "delivery";
    const district = this.deliveryDistrict();
    if (!this.nlu.entities.district && district)
      this.context.push(`Used the district from earlier: ${district.en}`);
    if (!district) {
      const faq = this.faqCandidates[0];
      if (faq && faq.score >= FAQ_OK) return this.answerFaq(faq);
      this.outcome = "CLARIFY";
      this.lines.push(
        this.prev.pendingIntent === "delivery" ? this.t.unknownDistrict() : this.t.askDistrict(),
      );
      this.state.pendingIntent = "delivery";
      return;
    }
    this.state.district = district.code;
    const quote = quoteDelivery({ place: district, zones: this.snapshot.zones });
    const name = this.lang === "bn" ? district.bn : district.en;
    if (!quote.ok) {
      this.delivery = {
        district: district.en,
        zone: null,
        viaDefaultZone: false,
        result: "not covered",
      };
      this.lines.push(this.t.deliveryNotCovered(name));
      return;
    }
    this.delivery = {
      district: district.en,
      zone: quote.zone.name,
      viaDefaultZone: quote.viaDefaultZone,
      result: `${formatMoney(quote.chargeMinor)}, ${quote.minDays}–${quote.maxDays} days`,
    };
    this.lines.push(
      this.t.delivery({
        district: name,
        zone: quote.zone.name,
        chargeMinor: quote.chargeMinor,
        free: quote.free,
        days: this.t.days(quote.minDays, quote.maxDays),
        cod: quote.cod,
        freeAboveMinor: quote.freeAboveMinor,
        gapMinor: quote.freeDeliveryGapMinor,
      }),
    );
    this.cards.push({
      type: "delivery",
      delivery: {
        districtEn: district.en,
        districtBn: district.bn,
        zoneName: quote.zone.name,
        chargeMinor: quote.chargeMinor,
        baseChargeMinor: quote.baseChargeMinor,
        free: quote.free,
        freeAboveMinor: quote.freeAboveMinor,
        freeDeliveryGapMinor: quote.freeDeliveryGapMinor,
        minDays: quote.minDays,
        maxDays: quote.maxDays,
        cod: quote.cod,
      },
    });
  }

  /** District named now, or the one from earlier in the chat ("koto din lage?" after "Rangpur?"). */
  private deliveryDistrict() {
    if (this.nlu.entities.district) return this.nlu.entities.district;
    if (
      !this.prev.district ||
      /outside|baire|বাইরে|all over|sara desh|সারা দেশ/u.test(this.nlu.normalized)
    )
      return null;
    return getDistrict(this.prev.district);
  }

  // ─── Recommendations ──────────────────────────────────────────────────────

  private recommend(): void {
    this.handler = "recommend";
    const { budgetMinor, tagWords } = this.nlu.entities;
    let pool = [...this.snapshot.products];
    if (this.nlu.productWords.length) {
      const match = matchProducts(this.index.products, this.nlu.productWords);
      if (match && match.kind !== "none") {
        pool = match.kind === "single" ? [match.product] : match.products;
        this.matching = {
          decision: match.kind,
          candidates: match.candidates
            .slice(0, 5)
            .map((c) => ({ name: c.product.name, score: round(c.score) })),
        };
      }
    }
    const picks = pool
      .map((p) => {
        const affordable = p.variants.filter(
          (v) => inStock(v) && (budgetMinor === null || v.priceMinor <= budgetMinor),
        );
        const variant =
          affordable.find((v) => v.isDefault) ??
          affordable.sort((a, b) => a.priceMinor - b.priceMinor)[0];
        const tagScore = tagWords.filter((t) => p.tags.includes(t)).length;
        return variant ? { product: p, variant, tagScore } : null;
      })
      .filter(
        (x): x is { product: SnapshotProduct; variant: SnapshotVariant; tagScore: number } =>
          x !== null,
      );
    const tagged = picks.some((p) => p.tagScore > 0) ? picks.filter((p) => p.tagScore > 0) : picks;
    const top = tagged
      .sort(
        (a, b) =>
          b.tagScore - a.tagScore ||
          Number(b.product.featured) - Number(a.product.featured) ||
          a.product.name.localeCompare(b.product.name),
      )
      .slice(0, 3);
    if (top.length === 0) {
      this.outcome = "NOT_FOUND";
      this.lines.push(this.t.recommendNone(budgetMinor));
      return;
    }
    this.lines.push(
      this.t.recommend(
        budgetMinor,
        top.map((x) => `${x.product.name} ${x.variant.name}: ${formatMoney(x.variant.priceMinor)}`),
      ),
    );
    this.cards.push({
      type: "products",
      items: top.map((x) => this.card(x.product, x.variant.id)),
    });
    for (const x of top) this.mention(x.product, x.variant);
    this.state.focusProductIds = top.map((x) => x.product.id);
    this.state.pendingChoice = top.map((x) => ({
      id: x.product.id,
      label: x.product.name,
      kind: "product",
    }));
  }

  // ─── FAQs and policies ────────────────────────────────────────────────────

  private answerFaq(faq: FaqCandidate): void {
    this.intent = "faq";
    this.handler = "faq";
    this.faqUsed = faq.title;
    this.lines.push(faq.content);
    this.cards.push({ type: "source", kind: "faq", title: faq.title });
  }

  private faqOrPolicy(): void {
    const { policyType, mentionsPolicy } = this.nlu.entities;
    const faq = this.faqCandidates[0];
    const picked = this.snapshot.faqs.find((f) => f.id === this.nlu.faqId);
    if (picked && !(mentionsPolicy && policyType)) {
      return this.answerFaq({ ...picked, score: 1 });
    }
    const policy = policyType
      ? this.snapshot.policies.find((p) => p.policyType === policyType)
      : undefined;
    if (policy && (mentionsPolicy || !faq || faq.score < FAQ_GOOD)) {
      this.handler = "policy";
      this.faqUsed = policy.title;
      this.lines.push(this.t.policy(policy.title, summarize(policy.content)));
      this.cards.push({ type: "source", kind: "policy", title: policy.title });
      return;
    }
    if (faq && faq.score >= FAQ_OK) return this.answerFaq(faq);
    if (policyType) {
      this.handler = "policy_missing";
      this.outcome = "FALLBACK";
      this.lines.push(this.t.policyMissing());
      this.contactCard();
      return;
    }
    this.fallback();
  }

  // ─── Choices, escalation, fallback ────────────────────────────────────────

  private pick(choice: number): void {
    const options = this.prev.pendingChoice;
    const option = choice === -1 ? options[options.length - 1] : options[choice - 1];
    if (!option) {
      this.handler = "choice_invalid";
      this.outcome = "CLARIFY";
      this.lines.push(this.t.askProduct());
      this.offerChoices(
        options,
        this.prev.pendingIntent,
        this.prev.pendingQuantity,
        this.prev.pendingSize,
      );
      return;
    }
    this.context.push(`Picked option ${choice === -1 ? options.length : choice}: ${option.label}`);
    const intent = this.prev.pendingIntent ?? "price";
    this.intent = intent;
    if (option.kind === "variant") {
      const product = this.snapshot.products.find((p) =>
        p.variants.some((v) => v.id === option.id),
      );
      const variant = product?.variants.find((v) => v.id === option.id);
      if (!product || !variant) return this.fallback();
      this.state.focusProductIds = [product.id];
      const size =
        variant.sizeValue && variant.sizeUnit ? toSize(variant.sizeValue, variant.sizeUnit) : null;
      if (intent === "quote") {
        this.state.focusVariantId = variant.id;
        if (!size) {
          // Variants without a size: quote that exact variant.
          return this.quoteVariant(product, variant, this.prev.pendingQuantity ?? 1);
        }
        return this.quote(product, size, this.prev.pendingQuantity ?? 1);
      }
      return this.singleProduct(product, size, intent);
    }
    const product = this.index.productById.get(option.id);
    if (!product) return this.fallback();
    this.state.focusProductIds = [product.id];
    if (intent === "quote")
      return this.quote(product, this.prev.pendingSize, this.prev.pendingQuantity ?? 1);
    if (intent === "product_info") return this.productInfo(product);
    if (intent === "offers") return this.offersFor(product);
    return this.singleProduct(product, this.prev.pendingSize, intent);
  }

  private quoteVariant(product: SnapshotProduct, variant: SnapshotVariant, quantity: number): void {
    this.state.focusVariantId = variant.id;
    const size =
      variant.sizeValue && variant.sizeUnit ? toSize(variant.sizeValue, variant.sizeUnit) : null;
    if (size) return this.quote(product, size, quantity);
    const only: SnapshotProduct = { ...product, variants: [variant] };
    return this.quote(only, null, quantity);
  }

  private escalate(handler: string, text: string): void {
    this.handler = handler;
    this.outcome = "ESCALATION";
    this.state.escalated = true;
    this.lines.push(text);
    this.contactCard();
  }

  private fallback(): void {
    this.handler = "fallback";
    this.outcome = "FALLBACK";
    this.intent = this.intent === "choice" ? "unknown" : this.intent;
    this.lines.push(this.t.fallback());
    this.failed();
  }

  /** Two failed answers in a row → offer the store team (E9). */
  private failed(): void {
    this.state.failedTurns = this.prev.failedTurns + 1;
    if (this.state.failedTurns >= 2) {
      this.lines.push(this.t.offerHuman());
      this.contactCard();
      this.context.push("Second failed answer in a row: offered the store team");
    }
  }

  private offerChoices(
    options: ConversationState["pendingChoice"],
    intent: Intent | null,
    quantity: number | null,
    size: Size | null,
  ): void {
    this.state.pendingChoice = options;
    this.state.pendingIntent = intent;
    this.state.pendingQuantity = quantity;
    this.state.pendingSize = size;
    this.cards.push({ type: "choices", options: options.map(({ id, label }) => ({ id, label })) });
  }

  private contactCard(): void {
    if (this.cards.some((c) => c.type === "contact")) return;
    this.cards.push({
      type: "contact",
      phone: this.snapshot.store.phone,
      whatsapp: this.snapshot.store.whatsapp,
    });
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private variantChoices(product: SnapshotProduct): ConversationState["pendingChoice"] {
    return product.variants.map((v) => ({
      id: v.id,
      label: `${v.name} · ${formatMoney(v.priceMinor)}`,
      kind: "variant",
    }));
  }

  private priced(product: SnapshotProduct, variant: SnapshotVariant): PricedItem {
    return {
      variantId: variant.id,
      productId: product.id,
      categoryId: product.categoryId,
      label: `${product.name} ${variant.name}`,
      unitPriceMinor: variant.priceMinor,
    };
  }

  private line(v: SnapshotVariant): VariantLine {
    const state = stockState(v);
    return {
      name: v.name,
      priceMinor: v.priceMinor,
      inStock: state !== "OUT_OF_STOCK",
      low: state === "LOW_STOCK",
      qty: state === "LOW_STOCK" ? v.stockQty : null,
    };
  }

  private card(product: SnapshotProduct, highlightVariantId: string | null): ProductCardData {
    return {
      productId: product.id,
      name: product.name,
      categoryName: product.categoryId
        ? (this.index.categoryName.get(product.categoryId) ?? null)
        : null,
      imageUrl: product.imageUrl,
      productUrl: product.productUrl,
      variants: product.variants.map((v) => {
        const state = stockState(v);
        return {
          id: v.id,
          name: v.name,
          priceMinor: v.priceMinor,
          compareAtMinor: v.compareAtMinor,
          stock: state,
          stockQty: state === "LOW_STOCK" ? v.stockQty : null,
        };
      }),
      highlightVariantId,
      offers: this.offersOn(product, null).map((o) => this.offerLabel(o)),
    };
  }

  private mention(
    product: SnapshotProduct,
    variant: SnapshotVariant | null,
    wasInStock?: boolean,
  ): void {
    this.mentions.push({
      productId: product.id,
      variantId: variant?.id ?? null,
      productName: product.name,
      wasInStock: wasInStock ?? (variant ? inStock(variant) : product.variants.some(inStock)),
    });
  }

  private categoryNames(): string[] {
    return this.snapshot.categories
      .filter((c) => this.snapshot.products.some((p) => p.categoryId === c.id))
      .map((c) => c.name);
  }

  private matchedCategory(): string | null {
    const match = matchProducts(this.index.products, this.nlu.productWords);
    return match?.kind === "category" ? match.category.name : null;
  }
}

function inStock(v: SnapshotVariant): boolean {
  return stockState(v) !== "OUT_OF_STOCK";
}

/** The variant with the same size (1 kg = 1000 g), or null. */
export function variantBySize(product: SnapshotProduct, size: Size): SnapshotVariant | null {
  return (
    product.variants.find((v) => {
      if (v.sizeValue === null || v.sizeUnit === null) return false;
      const own = toSize(v.sizeValue, v.sizeUnit);
      return own.dimension === size.dimension && own.base === size.base;
    }) ?? null
  );
}

function sizeLabel(size: Size): string {
  const unit = { G: "g", KG: "kg", ML: "ml", L: "litre", PCS: "pcs" }[size.unit];
  return `${size.value} ${unit}`;
}

/** Opening paragraphs of a policy, up to ~400 characters, cut at a sentence end. */
export function summarize(content: string): string {
  const paragraphs = content
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  let text = paragraphs[0] ?? "";
  for (const p of paragraphs.slice(1)) {
    if (text.length + p.length + 1 > 400) break;
    text = `${text}\n${p}`;
  }
  if (text.length <= 400) return text;
  const cut = text.slice(0, 400);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("। "));
  return end > 100 ? cut.slice(0, end + 1) : `${cut.trimEnd()}…`;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
