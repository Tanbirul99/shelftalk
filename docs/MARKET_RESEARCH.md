# Market Research

> **v2 note (2026-12-12):** the project is now **portfolio-first** (see PRODUCT_REQUIREMENTS.md v2). This research is kept as background. It explains *why* the product focuses on grounded price, stock and delivery answers for Bangladeshi grocery stores, and it supports the README and interview story. The commercial sections (§7 willingness to pay, client pricing) are no longer part of the build plan.

> **Status:** Planning document, version 1.0. Research was done on **2026-12-12**.
> **Scope:** This document asks whether an AI customer-support chatbot for e-commerce is worth building, where a solo developer can compete, and how to position it.
> **Honesty rule:** Each important claim links to a source in [§9](#9-sources). Market-size reports disagree a lot, and many statistics come from vendors with an interest. Where that matters, the text says so. **Competitor prices change often, so check them again before quoting them to anyone.**

---

## 1. Executive summary

| Question | Short answer |
|---|---|
| Is there real demand? | **Yes, but crowded globally.** Analysts put the 2025 chatbot / conversational-commerce market at roughly **US$9–16B**, growing at double digits. Retail and e-commerce is one of the largest end-user segments. Repetitive questions (order status, price, stock, delivery) are a well-documented support burden. |
| Can a solo developer win the generic market? | **No.** Tidio, Gorgias, Intercom, Chatbase, Botpress and Shopify's free **Shopify Inbox** already sell catalog-aware AI chat. Shopify Inbox is **free**, and its listing says it *"connects to your catalog, inventory, and policies automatically"*. |
| Where is the realistic gap? | **Small and mid-sized Bangladeshi food and grocery D2C brands with their own websites.** Global tools don't advertise these as first-class: BDT pricing, Bangla/Banglish input, district-based delivery charges ("inside / outside Dhaka"), cash on delivery (COD), and bulk-pack offers. Their USD per-conversation pricing is also expensive relative to BD SMB budgets. |
| What is the most valuable problem? | **Answering "price / stock / how much for N packs / delivery charge to my district" accurately and instantly**, using the store's real data, with the calculation shown. |
| Best first segment | Bangladeshi food, grocery and organic-product D2C brands (honey, ghee, oils, spices, dates, rice, snacks) with **50–2,000 SKUs**, their own website and a small support team. |
| Biggest market risk | Bangladeshi commerce is **Facebook-first**: many orders start in Messenger, not on a website. A website-only widget covers only part of the support load. Mitigation: design the engine to be channel-agnostic, and make Messenger the first post-MVP channel. |
| Recommendation | **Build it.** Use the BD grocery niche as the design anchor and demo story, and keep the core engine market-agnostic. It is a strong portfolio project. It is a plausible, *small* client-acquisition tool, not a venture-scale business on its own. |

---

## 2. Market demand

### 2.1 Global market size (indicative only)

Published 2025 estimates vary by definition (chatbots only vs. all of "conversational commerce"):

| Publisher | Segment | 2025 estimate | Forecast |
|---|---|---|---|
| Grand View Research | Chatbot market | US$9.6B | 19.6% CAGR 2026–2033 |
| Mordor Intelligence | Chatbot market | US$9.30B | — |
| Mordor Intelligence | Conversational commerce | US$11.26B | US$22.56B by 2031 |
| Kings Research | Conversational commerce | US$9.48B | US$24.54B by 2032 |
| MarketIntelo | Conversational commerce | US$15.6B | US$124.8B by 2034 |

Mordor also reports that **chatbots held ~47.9%** of the conversational-commerce market in 2025, and **retail and e-commerce ~27.8%** of it.

**What this means for us:** the market is large and growing, so demand exists. The size also explains why well-funded competitors are already there. The numbers say nothing about whether *small Bangladeshi stores* will pay. That question is handled in §2.3.

### 2.2 The support problem businesses want solved

- **Order-status questions ("Where is my order?", or WISMO)** are widely cited as the largest single category of e-commerce support tickets. Estimates run from **20–50%** of volume and are higher at peak season. These figures come mostly from vendor blogs (eesel, Chatbase, ClickPost, Parcel Perform), so treat them as directional, not precise.
- **Routine product questions** (price, availability, variants, ingredients, delivery charge) are the next large group. They are *easy to automate when the answer already exists in structured data*, which is the core idea of this project.
- **Cost:** human-handled tickets are often quoted at **US$4–22 each**. That source gives no citation, so use it only as a rough guide.
- **Where AI fails:** vendors themselves warn that chatbots should not guess on sensitive cases, for example *"my order says delivered but it's not here"*. **Escalating to a human is part of the product, not an afterthought.**

### 2.3 Bangladesh e-commerce context

| Fact | Figure | Source quality |
|---|---|---|
| E-commerce market size 2025 | **US$3–3.5B** (Statista / e-CAB via Dhaka Tribune) to **US$6.0B** (ECDB) to **US$7.4B** (ResearchAndMarkets) | Estimates disagree a lot. Use a range. |
| Formal e-commerce companies | **~2,500**, plus **at least 50,000** Facebook business pages | U.S. Commercial Service, Country Commercial Guide |
| Messenger users | **~51.9M** (May 2022, ~29.9% of population) | Dhaka Tribune (dated) |
| Payment preference | **COD is the large majority**: 60–80% of transactions (2022 industry estimate) to ">90% of users prefer COD" (e-CAB-based figure) | Several sources, varying dates |
| Delivery pricing | Courier rate cards are split **by zone**: e.g. Paperfly ৳70 same city / ৳110 periphery / ৳130 rest of country (first kg), plus ~1% COD fee outside the city. Pathao (2023): ৳70–80 inside Dhaka / ৳120–140 outside. | Courier rate cards |
| Delivery time | Pathao: ~24h inside Dhaka, 48–72h outside | Courier page (2023) |
| F-commerce behaviour | Shoppers see a post, then comment "inbox please" or message the page. Sellers often run informal support. | DHL BD guides, practitioner posts (anecdotal) |
| Online grocery | Chaldal is the market leader. Online grocery startups have struggled with profitability. Ghorer Bazar reports ~20% of sales from expatriate households. Khaas Food (est. 2015) runs online plus physical stores. | IFC, TBS News, UNB |
| Platforms | WooCommerce ranks first by share among Bangladeshi sites in one third-party tracker; Shopify ranks lower. | wmtips (rough) |

**Interpretation:**

1. **Delivery-charge and COD questions are structurally common in Bangladesh.** Pricing depends on zone and district, so customers *must* ask "how much to Rangpur?". This is deterministic data a bot can answer exactly.
2. **Price-in-inbox culture.** Many BD sellers hide prices behind "inbox", and price inconsistency is a reported consumer complaint (Dhaka Tribune). A bot that gives **transparent, consistent prices instantly** is a trust feature for D2C brands that publish prices.
3. **Most BD stores are not on Shopify.** WooCommerce and custom builds dominate. That weakens the strongest free competitor (Shopify Inbox) in this market.
4. **Facebook is the main channel.** This is the biggest strategic caveat. It is addressed in §6.4.

### 2.4 Which categories have the strongest demand?

Ranked by how much of their support load is **structured-data questions** a grounded bot can answer exactly:

| Category | Why demand is high | Fit |
|---|---|---|
| **Food / grocery / organic D2C** | Many variants (250g / 500g / 1kg), bulk and combo offers, shelf-life and ingredient questions, perishable delivery-area questions | **Best** |
| Cosmetics / personal care | Ingredients, authenticity, variants | Good |
| Fashion | Size and fit questions are subjective, and returns are complex | Medium: needs size guides, more LLM judgement |
| Electronics | Spec comparisons, warranty | Medium: needs richer attributes |

Grocery and food is the best first niche. Its questions are frequent, repetitive, numeric and verifiable, which is exactly where "deterministic logic + LLM language layer" beats a generic chatbot.

---

## 3. Competitor analysis

> Prices below were read from each vendor's **official pricing page on 2026-12-12** unless marked otherwise. "Billed annually" prices are shown where the page defaults to annual. Feature claims are **the vendor's own marketing**. We did not test them.

### 3.1 Summary table

| Product | Target customer | AI pricing model | Entry price (official page) | Catalog / inventory awareness | Free tier |
|---|---|---|---|---|---|
| **Tidio (Lyro)** | SMB e-commerce | Conversations (AI + human share one quota) | Starter **$33/mo billed annually** (50 conversations); Growth **from $63/mo**; Plus **from $300/mo + usage** | **Yes (vendor claim):** syncs catalog via Shopify, WooCommerce, product feed or API. "Stock awareness" is part of Product Recommendations. Order status from Shopify on all plans. | 50 human conversations/mo + **one-time** 50 Lyro conversations |
| **Gorgias** | Shopify-centric e-commerce brands | Helpdesk tickets **+** AI "automated interactions" | Pricing body shows no prices. The page's structured data lists Starter **$10/mo** (50 tickets), Basic **$50–60**, Pro **$300–360**, Advanced **$750–900**, plus a second, conflicting set. **Verify.** | Deep Shopify order and customer data. Helpdesk-first. | No (7-day trial) |
| **Intercom (Fin)** | Mid-market / SaaS / larger e-commerce | Seats **+ $0.99 per outcome** | Essential **$29** (shown with **$19** "new customers") / Advanced **$85** / Expert **$132** per seat/mo, billed annually. Fin standalone has a minimum commitment (e.g. 50 outcomes). | Via integrations and knowledge sources. General-purpose, not catalog-native. | 14-day trial |
| **Chatbase** | Anyone with docs / website content | Message credits (vary by model) | Hobby **$32/mo** annual ($40 monthly), 700 credits; Basic **$120** ($150), 4,000; Business **$400** ($500), 15,000 | Shopify integration on all tiers. Stripe/API/actions on Basic and up. Mainly **document/website RAG**. | **None** (7-day trial) |
| **Botpress** | Developers / agencies building custom bots | Conversations + included AI spend | Free **$0** (100 conversations); Plus **$150/mo** annual (250); Team **$750/mo** annual (1,500) | Build-it-yourself (tables, actions, integrations). Not catalog-native out of the box. | Yes: 100 conversations, capped storage |
| **Shopify Inbox** | Shopify merchants | Free | **Free** | **Yes:** *"Connects to your catalog, inventory, and policies automatically"*. AI sales associate. **Shopify only.** | Free |
| **BotSailor, Jadubot, FBecha, Insaf AI, etc. (BD local)** | BD F-commerce sellers | Varies | Not verified | Mostly **Messenger/WhatsApp automation**. Some claim Bangla support and inventory/COD features. | Not verified |

### 3.2 Per-competitor notes

#### Tidio
- **Core:** live chat, AI agent (Lyro), flows, helpdesk. Strong SMB e-commerce focus.
- **Strengths:** affordable entry point, a polished widget, and real catalog sync for Shopify and WooCommerce. Variant picker and add-to-cart in chat are advertised for both.
- **Weaknesses / limits:** the AI quota is small on lower plans (50 conversations). Lyro's price is not shown separately; the page says only that it costs more than Human-only. Pricing is in USD. No BD-specific delivery or COD logic is advertised.
- **Real-time price/stock:** claimed ("stock awareness always on").
- **Takeaway:** **the closest functional competitor.** We should not claim we are the only catalog-aware bot.

#### Gorgias
- **Core:** an e-commerce helpdesk (email, chat, social) with an AI Agent. Built around Shopify order data.
- **Strengths:** order actions (refund, cancel, edit) inside Shopify. Strong for brands that already have support teams.
- **Weaknesses:** two billing meters (tickets + AI interactions). The pricing page itself is ambiguous. It is aimed at established Shopify brands.
- **Takeaway:** not aimed at our segment. Its helpdesk depth is out of scope for us.

#### Intercom (Fin)
- **Core:** customer-service platform. Fin is billed per outcome.
- **Strengths:** high-quality AI and an enterprise-grade inbox.
- **Weaknesses for BD SMBs:** per-seat **plus** per-outcome USD pricing. At roughly ৳120 per US dollar (check the current rate), $0.99 per outcome is over ৳100 per resolved question. That is impractical for a store selling a ৳600 jar of honey.
- **Takeaway:** shows that **outcome-based pricing** is the industry direction. It is not a competitor in our segment.

#### Chatbase
- **Core:** train an AI agent on documents and websites, then embed it. Actions, integrations.
- **Strengths:** very fast setup, many integrations, multiple LLM choices.
- **Weaknesses:** credit-based pricing that depends on the model. No free plan. The default retrieval is **unstructured RAG over content**. Pricing, bulk offers and stock must come from integrations or actions, not from a native commerce data model.
- **Takeaway:** the archetypal "ChatGPT wrapper" pattern our product explicitly avoids for prices and stock.

#### Botpress
- **Core:** a developer platform for building agents, with tables, workflows and integrations.
- **Strengths:** flexible, with a free tier.
- **Weaknesses:** you build everything yourself. Not a turnkey e-commerce product for non-technical owners.
- **Takeaway:** an alternative for agencies, not for a non-technical grocery store owner.

#### Shopify Inbox
- **Core:** a free chat app with an AI sales associate that reads the catalog, inventory and policies.
- **Strengths:** free, native, and zero setup for Shopify merchants.
- **Weaknesses:** **Shopify-only.** Reviews mention limits such as no email replies and no CRM forwarding.
- **Takeaway:** **never target Shopify merchants as the primary segment.** We would lose to a free first-party tool.

#### Bangladeshi local tools (BotSailor, Jadubot, FBecha, Bikroy Buddy, Insaf AI)
- Mostly focused on **Facebook Messenger, Instagram and WhatsApp** automation, comment-to-inbox flows and order capture. Some claim Bangla support, COD/bKash handling and inventory tracking.
- **We could not verify their pricing, AI accuracy or catalog features.** The evidence is vendor marketing and directory listings.
- **Takeaway:** local competitors exist, and they own the Messenger channel. Our differentiation must be **accuracy and transparency of answers** (a deterministic quote engine with an explainable calculation) and **a website-first, self-hostable, open-source product**, not "we also do Messenger".

### 3.3 Capability matrix (what we verified vs. what we want)

| Capability | Tidio | Gorgias | Intercom | Chatbase | Botpress | Shopify Inbox | **This project (MVP)** |
|---|---|---|---|---|---|---|---|
| Catalog-aware answers | ✅ claimed | ✅ (Shopify) | ⚠️ via integrations | ⚠️ via integration | 🛠 DIY | ✅ (Shopify) | ✅ native |
| Works without Shopify | ✅ (WooCommerce, feed, API) | ⚠️ Shopify-centric | ✅ | ✅ | ✅ | ❌ | ✅ (own catalog + CSV) |
| Explainable bulk / combo price calculation | ❓ not advertised | ❓ | ❓ | ❓ | 🛠 DIY | ❓ | ✅ **core feature** |
| District / zone delivery charge (BD) | ❓ | ❓ | ❓ | ❓ | 🛠 DIY | ❓ | ✅ |
| Bangla / Banglish aware | ❓ | ❓ | ❓ | ⚠️ depends on LLM | ⚠️ depends on LLM | ❓ | ⚠️ best effort (see risks) |
| BDT-friendly / zero API cost option | ❌ USD | ❌ USD | ❌ USD | ❌ USD | ⚠️ free tier | ✅ free | ✅ self-host + local LLM |
| Self-hostable / open source | ❌ | ❌ | ❌ | ❌ | ⚠️ partial | ❌ | ✅ |
| Order tracking | ✅ Shopify | ✅ | ✅ | ⚠️ actions | 🛠 | ✅ | ❌ MVP (guidance + escalation); future |
| Messenger / WhatsApp | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ❌ MVP; first future channel |

Legend: ✅ supported (vendor claim) · ⚠️ partial / conditional · 🛠 possible but you build it · ❓ not advertised on the pages we reviewed (**not** proof that it is absent) · ❌ not supported.

---

## 4. Market gaps a small product can realistically address

1. **Grounded, explainable numeric answers.** "3 × 500g honey with the bulk offer plus delivery to Rangpur = ?" answered with a **line-by-line calculation and its conditions**, computed by code, never by the LLM. Competitors may compute this well, but they don't *advertise a visible calculation*. A visible calculation is a trust and verifiability feature and a strong portfolio demonstration.
2. **Bangladesh-specific commerce primitives as first-class settings.** District-to-zone delivery charges, COD availability per zone, BDT formatting (৳1,250), Bangla/English/Banglish queries, and product aliases ("modhu" = "honey" = "মধু").
3. **Non-Shopify stores.** BD stores are mostly on WooCommerce or custom builds. The best free competitor (Shopify Inbox) does not serve them.
4. **Cost.** USD per-conversation and per-outcome pricing is high for BD SMBs. A **self-hostable, open-source** system with **local or free-tier LLMs and bring-your-own-key** removes per-message vendor margins.
5. **Demand insight from conversations.** "Customers asked for *mustard oil 5L* 41 times this month while it was out of stock." That turns support logs into a merchandising signal. It is cheap to build because product matching is already structured.

**Gaps we deliberately do *not* chase in the MVP:** omnichannel inbox, helpdesk ticketing, order editing and refunds, email automation, voice, and marketing campaigns. These are crowded, and they are not core to the problem.

---

## 5. Target audience

### 5.1 Primary segment (initial)
**Bangladeshi food, grocery and organic-product D2C brands** that:
- run their **own website** (WooCommerce / custom / other), usually alongside a Facebook page;
- sell **50–2,000 SKUs** with size and weight variants and frequent bulk or combo offers;
- deliver nationwide with **zone-based delivery charges** and COD;
- have **1–10 people** answering repetitive questions by phone, Messenger and website chat.

Archetypes: honey, ghee, mustard oil, spices, dates, rice, tea, snacks and "safe food" brands, which are the kind of business the brief mentions.
**We will not use real brand names, logos or data in the demo.** The demo uses a fictional store (see GITHUB_SHOWCASE.md).

### 5.2 Secondary segments (later)
- Other BD lifestyle and consumer-goods D2C stores (cosmetics, home goods).
- South-Asian and other emerging-market SMB stores with similar COD and zone-delivery logistics (India, Pakistan, Nepal, Sri Lanka).
- International SMB stores that want a self-hosted, open-source, BYO-LLM support bot.

### 5.3 Who it is *not* for
- Shopify merchants who are happy with Shopify Inbox.
- Large marketplaces (Daraz, Chaldal) with in-house engineering teams.
- Businesses that need full helpdesk ticketing or a contact center.

---

## 6. Positioning

### 6.1 Recommendations

| # | Decision | Recommendation | Reason |
|---|---|---|---|
| 1 | Initial customer segment | BD food/grocery D2C brands with their own website (§5.1) | The most repetitive, numeric, verifiable questions, and poorly served by Shopify-centric, USD-priced tools |
| 2 | Geography | **Bangladesh first** (product defaults, demo, language). **Engine market-agnostic** (currency, zones and language are configuration). | A clear story, local domain knowledge, no code lock-in |
| 3 | Most valuable problem | Instant, accurate **price / stock / quantity-total / delivery-charge** answers with escalation | High frequency, measurable, and lost sales when it goes unanswered |
| 4 | Differentiators | (a) deterministic quote engine with a visible calculation; (b) BD commerce primitives; (c) zero-API-cost self-host and BYO-LLM; (d) out-of-stock demand insights; (e) open source | Each is cheap for us and is not a feature war with incumbents |
| 5 | Positioning statement | See below | |

### 6.2 Positioning statement

> **For** small and growing online food and grocery stores in Bangladesh **who** lose time and sales answering the same price, stock and delivery questions, **[Product]** is **an embeddable AI shopping assistant** that **answers from your real catalog, prices, offers and delivery zones, and shows the calculation**. **Unlike** generic AI chatbots that generate answers from documents, **[Product]** never invents a price, stock level or discount: every number comes from your store's data and is calculated by code. It runs free on your own server with local AI, or with your own AI key.

Working product names (repository names in GITHUB_SHOWCASE.md): **"Dokan Assist"**, **"Bazar Bot"**, **"ShelfTalk"**. Recommendation: **ShelfTalk**. It is market-neutral and memorable, and it avoids imitating existing brands. *Check trademark and domain availability before any commercial use.*

### 6.3 Bangladeshi grocery niche vs. a generic chatbot for all e-commerce

| Criterion | BD grocery niche | Generic chatbot |
|---|---|---|
| Competition | Low to medium (local Messenger tools; global tools not localised) | Extreme (Tidio, Intercom, Chatbase, Shopify Inbox and many others) |
| Product clarity | Concrete domain model (variants by weight, bulk offers, zone delivery) | Vague. Tends toward "upload docs, chat" (a wrapper) |
| Portfolio signal | Strong: shows domain modelling, deterministic business logic and AI integration | Weak: looks like a tutorial clone |
| Market size | Small | Large but unreachable |
| Reuse | High if the engine stays configuration-driven | — |

**Verdict:** start with the niche for **product decisions, defaults, seed data and messaging**, and keep the **engine generic** (currency, zones, language and offer types are data). This gives the specificity of a niche product without closing off the wider market.

### 6.4 The Facebook / Messenger question (main strategic risk)

Bangladeshi online selling is heavily Facebook-driven. A website widget alone addresses only part of the support load. The plan:

- **MVP:** website widget only, because it is fully controllable, free to build and easy to demo. Facebook's Messenger Platform requires a Meta app, page permissions and app review, which adds dependencies and approval time.
- **Architecture:** the conversation engine is **channel-agnostic** (`channel` field, adapter interface). That makes a Messenger adapter an additive, post-MVP phase.
- **Messaging to clients:** "Start with your website. Messenger support is on the roadmap."

---

## 7. Willingness to pay (hypotheses to validate)

These are **assumptions, not findings.** Validate them with 5–10 store-owner interviews before any commercial launch.

| Hypothesis | How to test |
|---|---|
| BD D2C owners will pay a **flat BDT monthly fee** (e.g. ৳1,500–5,000/mo) more readily than per-message USD pricing | Interviews, landing page with price options |
| Owners value **"never wrong about price"** over "sounds smart" | Show a demo with the calculation trace and collect feedback |
| Owners will maintain the catalog in our dashboard **only if import is easy** (CSV now, WooCommerce sync later) | Ask about current catalog tools and an acceptable setup time |
| Out-of-stock demand insight is a purchase driver | Show a mock analytics page and ask "would this change what you stock?" |
| Owners prefer a **managed hosted** service over self-hosting | Ask. Most SMBs will not self-host, so self-hosting is for developers and agencies. |

---

## 8. Risks and trade-offs (market side)

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Customers ask on Messenger, not the website | High | High | Channel-agnostic engine; Messenger adapter as the first post-MVP phase |
| Store owners won't keep a second catalog up to date | High | High | CSV import/export in MVP; WooCommerce product sync as a planned integration; bulk stock editing |
| Free competitors (Shopify Inbox) or cheap local tools | Medium | Medium | Avoid Shopify-first targeting; compete on accuracy, transparency, BD primitives and open source |
| Local LLM Bangla quality is weak | High | Medium | Deterministic templates for critical answers (in bn and en); aliases; optional commercial provider (see TECHNICAL_ARCHITECTURE.md) |
| Low willingness to pay among BD SMBs | Medium | Medium (low for portfolio goal) | Treat as a portfolio-first project; validate pricing before investing in commercial hosting |
| Vendor statistics are inflated | — | Low | Use ranges, mark sources as vendor claims, rely on our own eval metrics |

---

## 9. Sources

Accessed **2026-12-12**. Vendor sources are marked *(vendor)*.

**Market size and demand**
- Grand View Research, Chatbot Market Report: https://www.grandviewresearch.com/industry-analysis/chatbot-market
- Mordor Intelligence, Conversational Commerce Market: https://www.mordorintelligence.com/industry-reports/conversational-commerce-market
- Mordor Intelligence, Chatbot Market Size: https://www.mordorintelligence.com/industry-reports/global-chatbot-market/market-size
- Kings Research, Conversational Commerce Market: https://www.kingsresearch.com/report/conversational-commerce-market-2613
- MarketIntelo, Conversational Commerce Market: https://marketintelo.com/report/conversational-commerce-market/amp
- eesel.ai, Chatbots for order status, returns, shipping *(vendor)*: https://eesel.ai/blog/chatbots-for-order-status-returns-shipping
- Chatbase, AI order tracking / WISMO *(vendor)*: https://www.chatbase.co/blog/ai-agents-order-tracking-ecommerce
- ClickPost, AI in e-commerce customer service *(vendor)*: https://www.clickpost.ai/blog/ai-in-ecommerce-customer-service
- Parcel Perform, WISMO and conversational commerce *(vendor)*: https://www.parcelperform.com/insights/ecommerce-conversational-commerce-answering-wismo-inside
- IBM, E-commerce chatbots: https://www.ibm.com/think/topics/ecommerce-chatbot

**Bangladesh**
- U.S. International Trade Administration, Bangladesh Country Commercial Guide, E-commerce: https://www.trade.gov/country-commercial-guides/bangladesh-ecommerce
- Dhaka Tribune, "The price puzzle in Bangladesh's booming online market": https://www.dhakatribune.com/bangladesh/409462/the-price-puzzle-in-bangladesh%E2%80%99s-booming-online
- Dhaka Tribune, Messenger users estimate (2022): https://www.dhakatribune.com/business/274792/create-futuristic-customer-connection-that-matters
- ECDB, E-commerce in Bangladesh: https://ecdb.com/resources/sample-data/market/bd/all
- ECDB, Online grocery in Bangladesh: https://ecdb.com/resources/sample-data/market/bd/food
- Statista Market Insights, eCommerce Bangladesh: https://www.statista.com/outlook/emo/ecommerce/bangladesh
- ResearchAndMarkets, Bangladesh e-commerce: https://www.researchandmarkets.com/r/1r2vfp
- DHL Discover, Guide to F-commerce in Bangladesh: https://www.dhl.com/discover/en-bd/e-commerce-advice/e-commerce-trends/guide-to-f-commerce-in-bangladesh
- DHL Discover, How Facebook commerce works in Bangladesh: https://www.dhl.com/discover/en-bd/small-business-advice/starting-a-business/how-facebook-commerce-works-bangladesh
- Future Startup, COD still dominates e-commerce payments (2022): https://futurestartup.com/2022/10/09/cash-on-delivery-still-dominates-ecommerce-payments-instacod-aims-to-change-it-for-online-sellers/
- Paperfly, Delivery charges: https://paperfly.com.bd/charges/
- Pathao, Delivery and return charge (2023): https://help.pathao.com/?p=1725
- TBS News, Why online grocery startups struggle in Bangladesh: https://www.tbsnews.net/dropped/startups/why-online-grocery-startups-struggle-bangladesh-1389761
- IFC, Chaldal story: https://ifc.org/en/stories/2010/this-online-market-delivers-new-business-model
- UNB, Ghorer Bazar safe food products: https://unb.com.bd/category/Business/ghorer-bazar-offers-safe-food-products-focusing-on-health-sustainability/128591
- wmtips, E-commerce platforms in Bangladesh: https://www.wmtips.com/technologies/e-commerce/country/bd/
- arXiv, DAIEM: informal e-markets study (2025): https://arxiv.org/html/2506.12910v1

**Competitors (official pages read 2026-12-12)**
- Tidio pricing: https://www.tidio.com/pricing/
- Tidio product recommendations (Lyro) *(vendor)*: https://www.tidio.com/ai-agent/product-recommendations/
- Tidio help, Product Recommendations in Lyro: https://help.tidio.com/hc/en-us/articles/15960742181148-Product-Recommendations-in-Lyro
- Tidio, Get order status from Shopify: https://www.tidio.com/integrations/get-order-status-from-shopify/
- Gorgias pricing: https://www.gorgias.com/pricing
- Intercom pricing: https://www.intercom.com/pricing
- Chatbase pricing: https://www.chatbase.co/pricing
- Botpress pricing: https://botpress.com/pricing
- Shopify Inbox (App Store): https://apps.shopify.com/inbox
- BotSailor *(vendor)*: https://botsailor.com/blog/botsailor-a-global-ai-automation-brand-built-in-bangladesh
- Nucamp, AI tools for customer service in Bangladesh (mentions Jadubot) *(promotional)*: https://www.nucamp.co/blog/coding-bootcamp-bangladesh-bgd-customer-service-top-10-ai-tools-every-customer-service-professional-in-bangladesh-should-know-in-2025
- FBecha idea page: https://www.turbostarter.dev/ideas/ecommerce/fbecha
- Shahriar Labs, Bikroy Buddy: https://shahriarlabs.pages.dev/bikroy-buddy

**Language and AI quality (used for risk assessment)**
- Bhowmik et al., Bengali LLM benchmark (2026): https://aclanthology.org/2026.mmlow-main.1.pdf
- Evaluating LLMs' multilingual capabilities for Bengali (2025): https://arxiv.org/html/2507.23248v1
- Docker, Local LLM tool-calling evaluation: https://www.docker.com/blog/local-llm-tool-calling-a-practical-evaluation/
