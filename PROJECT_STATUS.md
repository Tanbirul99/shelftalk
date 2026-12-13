# Project Status: ShelfTalk (working name)

> AI e-commerce customer-support chatbot, built as a **GitHub portfolio project**.
> **Last updated:** 2026-12-13

## Current state
| Item | Status |
|---|---|
| Plan | ✅ **v2 (portfolio edition) complete.** Lighter scope, laptop-friendly |
| Code | ✅ **All 6 phases done, v1.0.0** (2026-12-13): 295 tests, eval 66/66, 9 browser tests, `npm audit` clean |
| Live demo | ✅ [shelftalk-demo.vercel.app](https://shelftalk-demo.vercel.app/demo), on Vercel Hobby, Neon Free and Groq's free tier |
| Next action | Owner: record the 2-minute video ([outline](docs/GITHUB_SHOWCASE.md#3-demo-strategy)) and try the demo on a real phone |

## Dev machine (checked 2026-12-12)
12 GB RAM · Intel i5-8265U (4 cores) · Intel UHD 620 (no dedicated GPU) · Node 24 · npm 11 · Git · **PostgreSQL 18 running natively**. No Docker, no Ollama, no pnpm, and none are needed.

## Phases
| # | Phase | Status | Tag |
|---|---|---|---|
| 1 | Foundation (Next.js, auth, onboarding, dashboard shell, CI) | ✅ Done | v0.1.0 |
| 2 | Store data & business engine (catalog, offers, delivery, KB, pricing tests) | ✅ Done | v0.2.0 |
| 3 | Answer engine without AI + Playground + eval | ✅ Done | v0.3.0 |
| 4 | AI layer (Groq, validator, memory) | ✅ Done | v0.4.0 |
| 5 | Embeddable chat widget + `/demo` storefront | ✅ Done | v0.5.0 |
| 6 | Conversations, analytics, deploy & showcase | ✅ Done | v1.0.0 |

Estimate: **≈ 10–11 weeks part-time** (~20 h/week) or **≈ 5–6 weeks full-time**.

## Key decisions
| # | Decision |
|---|---|
| D1 | **Data decides, AI talks:** code computes prices, stock, offers, totals and delivery charges; AI only understands and phrases |
| D2 | App-controlled pipeline (not an AI agent); works with **no AI** (rule-based mode) |
| D3 | Grounding validator: unverified numbers → template answer |
| D4 | **One Next.js app** with a pure `src/core` folder; npm; no monorepo, no Python, no Docker |
| D5 | No vector DB: exact DB lookups + in-app keyword/fuzzy search |
| D6 | Multi-tenant by `storeId`; one store per account; two seeded stores prove isolation |
| D7 | AI via one OpenAI-compatible adapter, configured in env (Groq default; Gemini/OpenRouter/Ollama possible) |
| D8 | Widget = tiny loader + iframe; allowed domains via CSP |
| D9 | Money in integer paisa; 3 offer types; offers don't stack |
| D10 | $0: local PostgreSQL + Groq free tier; demo on Vercel Hobby + Neon Free; read-only demo account |
| D11 | Fictional demo store "Deshi Pantry"; no real brands |

## Scope cut in v2 (see PRODUCT_REQUIREMENTS.md §7)
Multiple stores per account, CSV import, 2 offer types, per-store AI keys and encryption, extra AI SDK adapters, streaming, session tokens, contact form and live takeover, email/password reset, cron jobs and demo reset, dark mode, local Ollama as default.

## Known limitations (v1)
Website widget only (no Messenger/WhatsApp) · catalog managed in ShelfTalk (no WooCommerce sync) · no real order tracking · Bangla fluency depends on the cloud model · free tiers have limits and cold starts.

## Change log
| Date | Change |
|---|---|
| 2026-12-12 | v1 planning docs created (client-centric, 8 phases) |
| 2026-12-12 | **v2 plan:** portfolio-first, 6 phases, laptop-friendly stack |
| 2026-12-12 | Phase 1 committed (v0.1.0) |
| 2026-12-12 | Phase 2 built: catalog, offers, delivery zones, knowledge base, pricing/delivery engines, seed |
| 2026-12-12 | Phase 2 committed (v0.2.0) |
| 2026-12-12 | Phase 3 built: matching, rule-based NLU, answer engine, templates (en/bn), conversations tables, Playground with "Why?" panel, eval (66 cases) |
| 2026-12-12 | Phase 4 built: AI adapter, AI understanding and writing, grounding validator, daily AI cap, Playground AI switch, 59 held-out eval cases |
| 2026-12-13 | Phase 5 built: widget loader, chat page, public widget API, allowed websites, rate limits, settings page with live preview, `/demo` shop, browser tests |
| 2026-12-13 | Phase 6 built: conversations, analytics, overview, editable settings, read-only demo mode, demo conversations, README, decision records |
| 2026-12-13 | Deployed to Vercel and Neon; v1.0.0 |

## Phase 1 notes
- **Session reads under Cache Components:** `src/server/dal.ts` wraps the session + store lookup in `'use cache: private'` (browser-only cache, never on the server), as the bundled Next.js guide recommends. Without it, Next's instant-navigation validation flagged the DB lookup on every dashboard page. Server Actions use the uncached `requireUserForAction()`.
- **Local test accounts** for manual checks live in `tests/fixtures/test-accounts.json` (fake `.test` emails only).
- `npm audit` used to report `effect`, pulled in by the Prisma CLI. Since Phase 6 an `overrides` entry in `package.json` installs a patched 3.x version; remove it when Prisma does that itself.

## Phase 2 notes
- **Done-when check:** products/variants/offers/zones/FAQs/policies can be created, edited and deleted, and changes persist · S2 (3 × ৳520, bulk 10% = **৳1,404**) shows in the offer editor's live preview · pricing + delivery coverage ≥ 90% (CI gate) · `npm run db:seed` builds both demo stores (CI runs it twice) · every dashboard page has an empty state, a loading skeleton (`<Suspense>`) and an error boundary (`src/app/app/error.tsx`).
- **Engines are pure:** `src/core/pricing`, `delivery`, `districts`, `time` have no framework or DB imports. The offer editor and the delivery quick test run the same code in the browser that the assistant will use.
- **Data pages under Cache Components:** each page's header is static; the data part sits in `<Suspense>` and starts with `requireStoreForData()`, which calls `io()` so DB reads (and the driver's crypto) stay out of prerendering. The sidebar's active-link highlight also sits in `<Suspense>`, because the URL is unknown at build time on `[id]` routes.
- **Tenant safety:** every repository function takes `storeId`; IDs sent by the browser (categories, products, variants, offer targets, alternatives) are checked with `assertOwned` before writes. `tests/integration/tenant-isolation.test.ts` proves one store can't read or change another's data.
- **Product search** matches name, brand, SKU and partial aliases (`মধু` finds "কালোজিরা মধু"), via one parameterised SQL query for the alias array.
- **Dev tip:** after a Prisma schema change, run `npx prisma generate` **and** restart `npm run dev` (the dev server caches the client).

## Phase 3 notes
- **Done-when check:** S1, S2, S3, S4, S6, S7, S9 pass in rule-based mode (S5 and S8 pass too) · intent accuracy 100% on 66 golden cases (gate ≥ 75%) and 82/82 number checks · an ambiguous question ("honey 3 ta koto") returns clarifying chips · report in `docs/eval/phase3-rule-based.md`, and CI runs `npm run eval -- --check`.
- **Honest caveat:** the golden cases were written while the engine was built, so 100% means "no regressions", not "understands any phrasing". Phase 4 grows the set to 100+ cases with new phrasings.
- **Pipeline (all pure `src/core`):** `text` (normalise, Bangla digits, typo distance) → `nlu` (intent rules + entities: sizes, quantities like "3 ta"/"৩টি", budgets, districts, choices) → `matching` (IDF-weighted word match with aliases, Banglish/Bangla synonyms and typo tolerance; ≥ 0.75 match, 0.45–0.75 suggest) → `engine` (conversation memory + handlers using the Phase 2 pricing/delivery engines) → `templates` (English, or Bangla when the customer writes in Bangla script).
- **Same answers everywhere:** the engine takes a `StoreSnapshot`. The server builds it from the DB (ACTIVE products, active offers, published knowledge; cached per store and `contentVersion`); the eval and tests build it from the seed specs in memory (`prisma/seed/build.ts`, also used by the seed script).
- **Conversations:** `Conversation` (state JSON, status, `isTest`), `Message` (cards, trace, latency, `usedAi`), `ProductMention` (`wasInStock = false` = out-of-stock demand). Playground chats are saved with `isTest = true`.
- **Escalation (E9):** complaint/refund/"not received" words or asking for a person → contact buttons and `ESCALATED`; two failed answers in a row → offer the store team.
- **Plan deviation:** golden cases are typed TypeScript (`tests/eval/cases.ts`) instead of YAML, so no YAML dependency and the compiler checks every case.
- **Seed changes for the scenarios:** Mustard Flower Honey 250 g ৳280 / 500 g ৳520 / 1 kg ৳980; 5 L mustard oil out of stock (alternative: coconut oil); Outside Dhaka 2–5 days; honey + ghee combo ৳2,200; more `healthy`/`breakfast` tags; WhatsApp number on Deshi Pantry.

## Phase 4 notes
- **Result on Groq (`docs/eval/phase4-groq.md`):** intent accuracy 96.6% English and 94.5% Banglish (rules alone: 82.8% and 80.0%); held-out cases 60.3% → 89.7%; no number shown that the engine never said; S1–S9 pass; AI time p95 2.3 s.
- **What the gates missed:** reading all 72 AI replies of the first run by hand turned up two that used only true numbers and were still misleading: "the ৳2,200 combo with 5% off" (offers don't stack) and "500 g costs ৳1,560" (the price of three). Offer notes now stay on the cards, a quote has to say its quantity, and Bangla replies have to keep the product's own name.
- **How clean the numbers are:** the first run was made before any change. Afterwards the validator, the writing prompt and one product-matching step changed because of what it showed (held-out cases passed: 52 → 53 of 59; intent accuracy stayed the same).
- **Known misses:** "if it arrives broken, what happens?" is treated as a complaint (the customer gets contact buttons, not the policy) · "charr" (discount) and "bikash e dewa jabe" are misread · "only 3 left" in an AI reply doesn't always say which size · "shelf life 12 months" can become "12 months after you buy it" · some calls time out on the free tier (4 of about 170 at a 6 s limit), and those customers get the rule-based answer.
- **Pipeline (`src/core/ai`):** rules read the message → if they are unsure, the AI reads it (strict JSON schema) → the engine decides → the AI rewords the engine's answer → the validator checks it → any problem shows the template.
- **Rules keep the last word** on injections, complaints, greetings and choices they recognise, and on every number they can read. A quantity, size or budget from the AI counts only if the customer wrote it (in digits or words).
- **Fixed text stays fixed:** refusals, escalations, clarifying questions, "not found", offers, and the owner's FAQ and policy text are never reworded (FAQ and policy text may be translated for customers who write Bangla).
- **Validator (`validate.ts`):** numbers by kind (money, %, size), price belongs to the right product and size, product and offer names, promises (free, refund, guarantee, health…), required totals, out of stock, language, links, length.
- **Limits:** 4 s per AI call including one retry; at most 2 calls per message; after a failed call the turn goes on without AI. The daily cap is one atomic SQL statement per store and for the whole installation.
- **Default model:** `openai/gpt-oss-120b`, because Groq retired the older Llama models on 2026-08-16.
- **Held-out baseline (rules only):** intent 60.3%, 26 of 59 cases fully pass, against 100% on the golden cases. The rules were not changed to fit the held-out cases. The AI merge step was: it now accepts spelled-out counts ("two boxes", "duita") after they turned out to be dropped.
- **Known, local only:** on the dev laptop (Windows, Node 24.15) a test process that uses the database sometimes dies with exit code 3221226505 (3 of about 170 full runs). No assertion ever failed in those runs, and one crash hit a Phase 2 test that had not changed. The cause is not proven; [nodejs/node#56645](https://github.com/nodejs/node/issues/56645) looks similar. Run the tests again if it happens. CI runs on Linux with Node 22.

## Phase 5 notes
- **Parts:** `src/widget/loader.ts` (4.4 KB, 2.3 KB gzipped) draws the button in a Shadow DOM → `/embed/[key]` is the chat in an iframe → `POST /api/widget/chat` reuses `handleMessage()` from the Playground. No database migration was needed.
- **Who may show the widget:** the store's allowed websites, checked twice: CORS on `GET /api/widget/config` (no button elsewhere) and CSP `frame-ancestors` on the chat page (`src/proxy.ts`, because a page can't set its own response headers). All other pages refuse framing. `http://localhost:*` is allowed only in development. A key isn't a secret: a script outside a browser can still call the chat API, and the rate limits are what stops that.
- **Conversations are private to the visitor:** a random id in the iframe's own storage has to match. An unknown conversation id starts a new conversation.
- **Limits (`src/server/rate-limit.ts`):** 12 messages a minute per visitor, 40 a minute and 600 a day per address, 3,000 a day per store, all in `UsageCounter`. IP addresses are stored only as a keyed hash; counters older than 3 days are deleted.
- **IP address:** taken from `x-real-ip` / `x-forwarded-for`, which Vercel sets itself. On your own server, put a proxy in front that overwrites them, or a caller can pretend to be someone else.
- **Customers don't get** the trace or the "offers considered" list (it names offers that haven't started).
- **Found by the browser tests:** hidden screen-reader text made the chat scroll sideways on phones; the "I want to talk to a person" button in Bangla wasn't understood ("মানুষের").
- **Colours:** the green and yellow for small text got one step darker to reach WCAG AA contrast.
- **The seed resets the demo store's widget settings** and gives its products pictures and links to `APP_URL/demo`, so run it again after changing `APP_URL`.
- **Not checked:** real phones (only a phone-sized browser window), Safari and Firefox, real WordPress or Shopify sites.

## Phase 6 notes
- **One definition for all numbers:** every figure covers the customer conversations that *started* in the range (whole days in Dhaka), so cards, chart and tables agree. "Automated answer rate" is the share of replies with outcome ANSWERED; clarifying questions and refusals count as neither answered nor unanswered. Playground chats are left out.
- **Checked against the seed:** 60 conversations, 80 replies, 75% answered, 15% unanswered, 4 sent to a person and the out-of-stock list match a count made directly from the seed, without the database.
- **"Create FAQ" works end to end:** a browser test asks a question the bot can't answer, creates the FAQ from Analytics, asks again and gets the new answer.
- **Demo mode** ([ADR 5](docs/adr/0005-read-only-demo.md)): checks in `storeAction()`, the auth route, onboarding and the widget chat; a browser test runs the same build with `DEMO_MODE=true` and tries to get around it.
- **Bugs found by the new tests:** product questions crashed the assistant in a store without products (the first thing a new owner would try); `%` and `_` in a search matched everything, in Products' name search too.
- **Charts** are plain SVG and HTML (no chart library), with a table view and arrow-key reading.
- **Contrast:** green, yellow, red and grey small text got darker, because they sit on tinted badges.
- **Pictures:** `scripts/screenshots.ts` retakes all README pictures and the GIF from a running demo.
- **Deployment checked on 2026-12-13:** chat with AI (English and Bangla), product pictures, refused 90% discount, one-click dashboard, analytics numbers, blocked saving, sign-out, registration closed; at desktop and phone size, without console errors.
- **The address matters:** Vercel first gave the project another address than the one in `APP_URL` and `BETTER_AUTH_URL`, which broke signing out and the product pictures. The domain was changed to match.
- **Upkeep:** offers in the demo data have dates counted from the day of seeding; run the seed on Neon again every few weeks ([guide](docs/COST_AND_DEPLOYMENT.md#4-deploying-the-demo-step-by-step)).
- **Not checked yet:** real phones, Safari and Firefox.
