# Development Roadmap (v2: Portfolio Edition)

> **Version:** 2.0 · **Date:** 2026-12-12 · **6 phases.** Each phase ends with a working app, a commit and a tag.
> **Machine-friendly:** no Docker, no local AI, E2E tests run in GitHub Actions instead of on the laptop.

## Overview

| # | Phase | Result you can demo | Part-time (~20 h/wk) | Full-time |
|---|---|---|---|---|
| 1 | **Foundation** | Register → create store → dashboard shell | 1 wk | 3 days |
| 2 | **Store data & business engine** | Products, offers, delivery zones, FAQs + tested pricing/delivery engine | 2 wk | 1 wk |
| 3 | **Answer engine (no AI) + Playground** | A working bot with rule-based understanding and "Why?" trace | 2 wk | 1 wk |
| 4 | **AI layer** | Natural answers via Groq, context memory, validator, eval report | 1.5–2 wk | 1 wk |
| 5 | **Chat widget** | One-line embed on any site, cards, mobile, `/demo` storefront | 1.5–2 wk | 1 wk |
| 6 | **Insights & launch** | Conversations, analytics, live demo, README, video, v1.0 | 2 wk | 1 wk |
| | **Total** | | **≈ 10–11 weeks** | **≈ 5–6 weeks** |

```mermaid
flowchart LR
  P1[1 Foundation] --> P2[2 Store data & engine] --> P3[3 Answer engine] --> P4[4 AI layer] --> P5[5 Widget] --> P6[6 Insights & launch]
```

**Order logic:** business logic first, AI later. By Phase 3 the bot already answers correctly without AI, which proves "data decides, AI talks" early and keeps every phase demoable.

## Testing approach
| Type | Tool | Where it runs |
|---|---|---|
| Unit (pricing, delivery, matching, validator, NLU rules) | Vitest | Laptop + CI |
| Integration (repositories, tenant isolation) against PostgreSQL | Vitest | Laptop (native PG) + CI (PG service container) |
| Eval: golden conversation cases (YAML) | `npm run eval` | Rule-based mode in CI; Groq mode run manually, report committed |
| E2E (3–4 critical flows) | Playwright | **CI only** |

---

## Phase 1: Foundation
**Goal:** a clean, professional skeleton: register, create a store, see the dashboard.

**Tasks**
1. Create the Next.js app (TypeScript strict, App Router, ESLint, Prettier) with npm.
2. Tailwind + shadcn/ui; design tokens (emerald primary, zinc neutrals); Inter + Noto Sans Bengali fonts.
3. Prisma connected to the local PostgreSQL 18; first migration (auth tables + `Store`).
4. Better Auth: register, login, logout; protected `/app/*` routes.
5. Onboarding page: create store (name, phone, WhatsApp, language) → generates the public key.
6. Dashboard shell: sidebar (all menu items), top bar, user menu, placeholder pages with designed empty states.
7. `src/core` folder + ESLint boundary rule; Vitest set up with a first test.
8. GitHub Actions CI: lint, typecheck, test, build.
9. `.env.example`, README skeleton, MIT licence, `.gitignore`.

**Database:** `User`, `Session`, `Account`, `Verification`, `Store`.
**Done when**
- [ ] `npm install && npx prisma migrate dev && npm run dev` works from a fresh clone
- [ ] Register → onboarding → dashboard → logout → login works; `/app` redirects when logged out
- [ ] A second account gets its own store (no shared data)
- [ ] CI is green
- [ ] Dev server runs comfortably on the laptop (no Docker)

**Commit:** `chore: project foundation with auth, onboarding and dashboard shell` · tag `v0.1.0`

---

## Phase 2: Store data and business engine
**Goal:** everything the bot needs to know, managed in the dashboard, with the price and delivery logic tested in depth.

**Tasks**
1. Tenant-scoped repository layer + isolation test helper.
2. Categories (simple list) and products (table with search/filter, **inline price/stock edit**, product editor with variants, aliases, tags, alternatives).
3. `src/core/money`, `src/core/pricing` (percent, bulk tier, bundle; best-offer selection with reasons), `src/core/delivery` (64 districts en/bn + spellings, zones, free threshold).
4. Offers page with **live price preview** (same engine).
5. Delivery zones page (district picker grouped by division, Bangladesh preset, quick test).
6. Knowledge base page: FAQs (alternative phrasings) and policy pages.
7. Seed script: Deshi Pantry + Green Leaf Organics (catalog, offers, zones, KB) + demo user.

**Database:** `Category`, `Product`, `ProductVariant`, `ProductAlternative`, `Offer`, `OfferItem`, `DeliveryZone`, `KnowledgeEntry`.
**Tests:** ≥ 30 pricing cases (tier boundaries, expired offers, bundles complete/incomplete, rounding, timezone at midnight in Asia/Dhaka), delivery cases (spelling variants, default zone, free threshold), isolation tests (store A can't touch store B's products/offers).
**Done when**
- [ ] Owner can manage products/variants/offers/zones/FAQs; changes persist
- [ ] Scenario S2 (৳1,404) reproduces exactly in the offer preview
- [ ] Pricing + delivery coverage ≥ 90%
- [ ] `npm run db:seed` builds both demo stores
- [ ] Empty, loading and error states present on each page

**Commit:** `feat: catalog, offers, delivery zones and knowledge base with pricing engine` · tag `v0.2.0`

---

## Phase 3: Answer engine (no AI) and Playground
**Goal:** a bot that already answers correctly with **zero AI**, testable in the dashboard.

**Tasks**
1. `src/core/matching`: normalisation, aliases (global Banglish/Bangla list + store aliases), BM25 + fuzzy, thresholds, per-store cached index (`contentVersion`).
2. `src/core/nlu`: rule-based intent + entity parsing (sizes, quantities incl. "3 ta"/"৩টি", districts, budgets).
3. `src/core/engine`: pipeline, conversation state (focus, pending choice), handlers for all intents, escalation rule.
4. `src/core/templates`: replies in English and Bangla.
5. Shared chat components: message bubbles, **ProductCard**, **PriceBreakdown**, choice chips.
6. **Playground page** with the **"Why?" trace panel**.
7. Persist conversations/messages/product mentions (playground chats flagged `isTest`).
8. Eval runner + **≥ 50 golden cases**.

**Database:** `Conversation`, `Message`, `ProductMention`.
**Done when**
- [ ] S1, S2, S3, S4, S6, S7, S9 pass in rule-based mode
- [ ] Rule-based intent accuracy ≥ 75% on the eval set; numbers 100% correct
- [ ] Ambiguous product → clarifying chips
- [ ] Eval report committed: `docs/eval/phase3-rule-based.md`

**Commit:** `feat: deterministic answer engine with playground and eval harness` · tag `v0.3.0`

---

## Phase 4: AI layer
**Goal:** natural, multilingual understanding and replies, safely grounded.

**Tasks**
1. `src/core/llm`: `LlmProvider` interface, OpenAI-compatible provider (Groq default), `NoneProvider`.
2. AI NLU with a Zod schema → on invalid output, rule-based fallback.
3. AI phrasing from FACTS (tone, short replies, customer's language).
4. **Grounding validator** (numbers incl. Bangla digits, product names, offer names) → template fallback.
5. Prompt-injection hardening (DATA block, input cleaning, out-of-scope handling).
6. Timeout/retry/fallback; **daily AI cap** via `UsageCounter`.
7. Playground shows "AI" vs "Template" per message; trace includes the validator result.
8. Eval set grows to **≥ 100 cases** (English, Banglish, Bangla, injection, cross-store).

**Database:** `UsageCounter`.
**Done when**
- [x] Switching Groq ↔ rule-based is config-only (`AI_PROVIDER`)
- [x] With Groq: intent accuracy ≥ 90% (English), ≥ 80% (Banglish); **0 unvalidated numbers shown**
- [x] S5 and S8 pass; the AI going down → template answers, no visible error
- [x] Eval report: `docs/eval/phase4-groq.md`

**Commit:** `feat: provider-agnostic AI layer with grounding validator` · tag `v0.4.0`

---

## Phase 5: Chat widget
**Goal:** any website can add the bot with one line.

**Tasks**
1. Loader (`src/widget`, esbuild → `public/widget.js`, < 10 KB): Shadow DOM launcher, opens the iframe.
2. `/embed/[key]` chat page: welcome, suggestions, cards, chips, human-contact buttons, feedback 👍/👎, error/typing/rate-limit states, mobile full screen, en/bn UI text.
3. Public API: `GET /api/widget/config` (CORS allowlist), `POST /api/widget/chat`.
4. Allowed domains + CSP `frame-ancestors`; rate limits per visitor and IP.
5. Widget settings page: color, name, welcome, suggestions, position, **live preview**, **copy snippet**.
6. `/demo`: fake Deshi Pantry storefront with the widget embedded like a real site.

**Done when**
- [x] Snippet works on a different local origin (e.g. a static HTML file on another port); blocked on non-allowed origins
- [x] Works on a mobile viewport; keyboard accessible
- [x] Loader < 10 KB; chat UI loads only when opened
- [x] Playwright E2E in CI: open `/demo` → ask → see a product card

**Commit:** `feat: embeddable chat widget with demo storefront` · tag `v0.5.0`

---

## Phase 6: Insights and launch
**Goal:** the owner sees what customers ask; the project goes live and looks great on GitHub.

**Tasks**
1. Conversations page: list with filters, transcript with cards, "Why?" trace, escalated badge, mark resolved.
2. Analytics page: 4 KPI cards, conversations over time, top intents, most-asked products, **out-of-stock demand**, unanswered questions with a "Create FAQ" button.
3. Overview page: setup checklist, KPIs, "needs attention".
4. Synthetic conversation seed for analytics.
5. Read-only demo mode (server-side guard) + demo banner.
6. Deploy: Vercel Hobby + Neon Free + Groq free (see COST_AND_DEPLOYMENT.md).
7. README final, screenshots, hero GIF, 2-minute video, ADRs, known limitations, roadmap.
8. Quick security pass (checklist in TECHNICAL_ARCHITECTURE.md §7) + `npm audit`.

**Done when**
- [x] Live demo URL works (dashboard demo login + `/demo` widget) on desktop and mobile size: https://shelftalk-demo.vercel.app
- [x] Analytics numbers match the seeded data
- [x] When the AI cap is reached, the demo keeps working in rule-based mode
- [x] README quick start verified from a fresh copy with an empty database
- [x] GitHub Release v1.0.0

**Commit:** `release: v1.0.0` · tag `v1.0.0`

---

## Later (only if you want, after v1.0)
Facebook Messenger channel · WooCommerce product sync · CSV import · more offer types · multiple stores per account · streaming replies · dark mode · pgvector search.

## Working rules
- One phase at a time; finish its checklist before starting the next.
- Conventional commits; one branch per phase, merged to `main` with a tag.
- Update `PROJECT_STATUS.md` at the end of every phase.
- New ideas go to "Later" unless they fix a checklist item.
