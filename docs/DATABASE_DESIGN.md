# Database Design (v2: Portfolio Edition)

> **Version:** 2.0 · **Date:** 2026-12-12 · PostgreSQL + Prisma
> **Rules:** every tenant table has `storeId`; money in **integer paisa** (`*Minor`, ৳1 = 100); percentages in **basis points** (1000 = 10%); IDs are `cuid`; timestamps in UTC.

---

## 1. Tables (13 + auth)

| Table | Purpose |
|---|---|
| `User`, `Session`, `Account`, `Verification` | Better Auth (managed by the library) |
| `Store` | Tenant: profile, widget settings, public key, allowed domains (1 per user) |
| `Category` | Product groups |
| `Product` | Product info, aliases, tags |
| `ProductVariant` | Size, SKU, price, stock |
| `ProductAlternative` | "If out of stock, suggest…" links |
| `Offer` | Percent / bulk tier / bundle |
| `OfferItem` | What an offer applies to (and bundle contents) |
| `DeliveryZone` | Districts, charge, days, COD |
| `KnowledgeEntry` | FAQs and policy pages |
| `Conversation` | One chat with an anonymous visitor |
| `Message` | Customer/bot messages, cards, trace |
| `ProductMention` | Products asked about per message (analytics) |
| `UsageCounter` | Rate limits and the daily AI cap |

---

## 2. ER diagram

```mermaid
erDiagram
  User ||--o| Store : owns
  Store ||--o{ Category : has
  Store ||--o{ Product : has
  Store ||--o{ Offer : has
  Store ||--o{ DeliveryZone : has
  Store ||--o{ KnowledgeEntry : has
  Store ||--o{ Conversation : has
  Category ||--o{ Product : groups
  Product ||--|{ ProductVariant : "sold as"
  Product ||--o{ ProductAlternative : suggests
  Offer ||--|{ OfferItem : "applies to"
  Conversation ||--|{ Message : contains
  Message ||--o{ ProductMention : records

  Store {
    string id PK
    string ownerId FK,UK
    string name
    string publicKey UK
    string[] allowedDomains
    string phone
    string whatsapp
    json businessHours
    string currency
    string defaultLanguage
    json widgetSettings
    int dailyAiLimit
    int contentVersion
  }
  Category {
    string id PK
    string storeId FK
    string name
    int sortOrder
  }
  Product {
    string id PK
    string storeId FK
    string categoryId FK
    string name
    string brand
    text description
    text ingredients
    string shelfLife
    string imageUrl
    string productUrl
    string[] aliases
    string[] tags
    boolean featured
    enum status
  }
  ProductVariant {
    string id PK
    string storeId FK
    string productId FK
    string name
    string sku
    float sizeValue
    enum sizeUnit
    int priceMinor
    int compareAtMinor
    int stockQty
    boolean trackStock
    int lowStockAt
    boolean isDefault
  }
  ProductAlternative {
    string id PK
    string storeId FK
    string productId FK
    string alternativeId FK
  }
  Offer {
    string id PK
    string storeId FK
    string name
    enum type
    int percentBps
    json tiers
    int bundlePriceMinor
    string conditions
    datetime startsAt
    datetime endsAt
    boolean isActive
  }
  OfferItem {
    string id PK
    string storeId FK
    string offerId FK
    enum scope
    string categoryId FK
    string productId FK
    string variantId FK
    int quantity
  }
  DeliveryZone {
    string id PK
    string storeId FK
    string name
    string[] districts
    int chargeMinor
    int freeAboveMinor
    int minDays
    int maxDays
    boolean cod
    boolean isDefault
  }
  KnowledgeEntry {
    string id PK
    string storeId FK
    enum kind
    enum policyType
    string title
    text content
    string[] altQuestions
    boolean published
  }
  Conversation {
    string id PK
    string storeId FK
    string visitorId
    enum status
    json state
    boolean isTest
    int messageCount
    datetime lastMessageAt
  }
  Message {
    string id PK
    string storeId FK
    string conversationId FK
    enum role
    text content
    string intent
    enum outcome
    json cards
    json trace
    boolean usedAi
    int latencyMs
    smallint feedback
  }
  ProductMention {
    string id PK
    string storeId FK
    string messageId FK
    string productId FK
    string variantId FK
    string productName
    boolean wasInStock
  }
  UsageCounter {
    string key PK
    datetime windowStart PK
    int count
  }
```

---

## 3. Key fields and rules

**Store:** `ownerId` unique (one store per user). `publicKey` = `pk_` + 24 random chars, unique. `allowedDomains` max 10 origins. `widgetSettings` JSON (color, botName, welcome {en, bn}, suggestions[], position), validated by Zod. `contentVersion` increments on any catalog/offer/zone/KB change; it invalidates the in-memory search index.

**Product / Variant:**
- `status`: ACTIVE / DRAFT / ARCHIVED (the bot sees only ACTIVE).
- Each product has ≥ 1 variant and exactly one `isDefault` variant.
- `sku` unique per store. `priceMinor ≥ 0`. `compareAtMinor` null or > price. `stockQty ≥ 0`.
- `sizeValue` (float, e.g. 0.5) + `sizeUnit` (G, KG, ML, L, PCS): both set or both null. `aliases`/`tags` ≤ 20 each; aliases are stored lowercase.
- Editing a product keeps existing variant IDs, so offers that target a variant survive edits.

**Offer:**
| type | Required fields | Example |
|---|---|---|
| `PERCENT` | `percentBps` (1–9000) | Winter 5% off on Honey category |
| `BULK_TIER` | `tiers` = `[{minQty, percentBps}]` ascending | 3+ → 10%, 6+ → 15% |
| `BUNDLE` | `bundlePriceMinor` + ≥ 2 `OfferItem`s with `scope = VARIANT` and `quantity` | Honey 500 g + Ghee 500 g = ৳1,800 |

- `OfferItem.scope`: ALL / CATEGORY / PRODUCT / VARIANT. Exactly the matching FK is set (DB CHECK).
- Owners pick dates; `startsAt` is the start of that day and `endsAt` the start of the day **after** the end date, both in Asia/Dhaka (so the end day is inclusive). `endsAt > startsAt` (CHECK). Offers don't stack; the engine picks the best one.

**DeliveryZone:** `districts` = array of district codes from the constant list in `src/core/districts` (64 districts, en/bn names, spellings). A district may appear in only one zone per store (validated in the service + tested). One `isDefault` zone per store (partial unique index). `minDays ≤ maxDays`.

**KnowledgeEntry:** `kind` FAQ / POLICY. `policyType` RETURN, DELIVERY, PAYMENT, HOW_TO_ORDER, ORDER_TRACKING, ABOUT (one published entry per type). FAQ answer ≤ 2,000 chars; policy ≤ 10,000.

**Conversation:**
- `status`: OPEN / ANSWERED / UNRESOLVED / ESCALATED / CLOSED.
- `isTest = true` for playground chats (excluded from analytics).
- Status is updated after each bot turn: escalation → ESCALATED; fallback/not-found as the last turn → UNRESOLVED; otherwise ANSWERED.
- CLOSED = the owner marked it resolved. Reopening restores the status above, and so does a new message from the customer.
- In demo mode, widget chats are saved with `isTest = true` too, so visitors never see each other's chats.

**Conversation (also):** `language` (en/bn, last detected), `state` JSON = the engine's memory (`focusProductIds`, `focusVariantId`, `lastQuantity`, `district`, `language`, `pendingChoice`, `pendingIntent`, `failedTurns`, `escalated`…); unknown/missing fields fall back to defaults when read. Playground visitor ids are `playground:{userId}`.

**Message:** `role` CUSTOMER / BOT. `outcome` ANSWERED / CLARIFY / NOT_FOUND / FALLBACK / ESCALATION / REFUSED. `trace` JSON powers the "Why?" panel. `usedAi` shows whether AI or a template produced the text.

**ProductMention:** written when the engine matches/recommends products. `wasInStock = false` rows produce the **out-of-stock demand** report. `productName` is a snapshot.

**UsageCounter:** key examples `rl:visitor:{id}`, `rl:ip:{hash}`, `ai:day:{storeId}`, `ai:day:global`. Atomic upsert increment.

---

## 4. Indexes

| Table | Index |
|---|---|
| Store | UK `publicKey`, UK `ownerId` |
| Category | (`storeId`, `sortOrder`) |
| Product | (`storeId`, `status`), (`storeId`, `categoryId`) |
| ProductVariant | UK (`storeId`, `sku`), (`productId`), partial UK (`productId`) WHERE `isDefault` |
| ProductAlternative | UK (`productId`, `alternativeId`) |
| Offer | (`storeId`, `isActive`) |
| OfferItem | (`offerId`), (`storeId`, `productId`), (`storeId`, `variantId`), (`storeId`, `categoryId`) |
| DeliveryZone | (`storeId`), partial UK (`storeId`) WHERE `isDefault` |
| KnowledgeEntry | (`storeId`, `kind`, `published`) |
| Conversation | (`storeId`, `lastMessageAt` DESC), (`storeId`, `status`) |
| Message | (`conversationId`, `createdAt`), (`storeId`, `createdAt`), (`storeId`, `intent`) |
| ProductMention | (`storeId`, `createdAt`), (`storeId`, `productId`) |

Every composite index starts with `storeId`, matching the tenant-scoped queries.

---

## 5. Not created (on purpose)
StoreMember (one owner), Inventory (stock is on the variant), separate Discount/Promotion (one Offer table), separate FAQ/Document tables (one KnowledgeEntry), ChatSession (= Conversation), AnalyticsEvent (metrics come from Message/ProductMention), AI config table (env config), District table (code constant).

---

## 6. Seed data
`npm run db:seed` (`prisma/seed.ts`, data in `prisma/seed/data.ts`). Re-runnable: it replaces only the two seed stores' content and never touches other users. Every row passes the same Zod schemas as the dashboard.
- **Deshi Pantry** (fictional, main demo): 8 categories, 31 products / 63 variants (honey, molasses, ghee, oils, rice, spices, lentils, tea, dry fruits, snacks), out-of-stock and low-stock items, one draft, Bangla/Banglish aliases, alternatives for out-of-stock items. 5 offers: honey bulk tier (3+ → 10%, 6+ → 15%), ghee 5%, honey + ghee combo ৳2,200 (1 kg + 1 kg), one scheduled, one expired (dates relative to the seed day). 3 delivery zones (Inside Dhaka ৳70 · Dhaka Suburbs ৳100 · Outside Dhaka ৳130, 2–5 days, default, COD), 12 FAQs, 5 policy pages (order tracking left missing on purpose).
- **Green Leaf Organics** (second store): 6 products with overlapping names, 1 offer, Dhaka-only delivery (no default zone), 3 FAQs, 1 policy.
- **Owner accounts** `demo@shelftalk.test` and `greenleaf@shelftalk.test`; passwords live in `tests/fixtures/test-accounts.json` (local test values only).
- IDs are deterministic (`dp-prod-mustard-honey`, `dp-var-mustard-honey-1kg`, `dp-offer-honey-bulk`, …) so tests and demo links stay stable.
- **60 invented conversations** over the last 30 days for Deshi Pantry (`prisma/seed/conversations.ts`). Only the questions are written by hand; the rule-based engine answers them, so every card, trace and number is real. Re-running the seed replaces them (`visitorId` starts with `seed-visitor-`) and keeps other chats.
- On a database that isn't on the same computer, the owner accounts get random passwords instead of the ones in the fixture file.
