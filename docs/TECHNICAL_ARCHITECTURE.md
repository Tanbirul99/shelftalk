# Technical Architecture (v2: Portfolio Edition)

> **Version:** 2.0 · **Date:** 2026-12-12
> **Design constraints:** solo developer; dev machine with **12 GB RAM, 4-core i5 laptop CPU, no dedicated GPU**; **$0** budget; must look professional on GitHub.

---

## 1. Overview

**One Next.js application** (TypeScript) + **PostgreSQL**. Inside the app, a **framework-free `src/core` folder** holds all business logic so it can be unit-tested and run by the eval script. The widget loader is a tiny script built with esbuild. AI runs **in the cloud on a free tier** (Groq by default) through one adapter, and the bot also works with **no AI** (rule-based mode).

No Docker, no Python service, no vector database, no queue, no local LLM required.

```mermaid
flowchart LR
  subgraph Site["Any store website"]
    L["widget.js<br/>(launcher)"] --> F["Chat iframe<br/>/embed/[key]"]
  end
  O["Store owner"] --> D["Dashboard<br/>/app/*"]

  subgraph App["ShelfTalk (Next.js app)"]
    D --> SA["Server actions"]
    F --> API["/api/widget/*"]
    API --> CORE["src/core<br/>engine · pricing · delivery<br/>matching · validator"]
    SA --> REPO["src/server/repositories<br/>(tenant-scoped)"]
    CORE --> REPO
    CORE --> LLM["LLM adapter<br/>(OpenAI-compatible)"]
  end

  REPO --> DB[("PostgreSQL<br/>local: native PG 18<br/>demo: Neon Free")]
  LLM --> G["Groq free tier (default)<br/>or Gemini / OpenRouter / Ollama"]
  LLM -. "off / quota out / error" .-> RB["Rule-based mode<br/>+ templates"]
```

---

## 2. Technology choices

| Concern | Choice | Reason |
|---|---|---|
| Language | **TypeScript (strict)** | One language for UI, API, logic and widget |
| Framework | **Next.js (App Router, current stable)** | Dashboard + API + embed page in one deployable; free hosting on Vercel |
| Package manager | **npm** (already installed) | Single package; no workspace tooling needed |
| Database | **PostgreSQL**: native PG 18 locally (already running), **Neon Free** for the demo | Relational data with constraints; no Docker overhead |
| ORM | **Prisma** | Type-safe queries and migrations |
| UI | **Tailwind CSS + shadcn/ui**, lucide icons, Recharts (via shadcn charts) | Professional SaaS look with little custom CSS |
| Validation | **Zod** (forms, API input, AI structured output) | One schema everywhere |
| Auth | **Better Auth** (email + password, Prisma adapter) | Free, self-hosted, no external service |
| AI | **OpenAI-compatible HTTP adapter** (`src/core/llm`, plain `fetch`, no SDK) | One adapter covers Groq, Gemini's OpenAI-compatible endpoint, OpenRouter, Ollama, OpenAI |
| Matching / FAQ search | **In-app** normalisation + aliases + BM25 + fuzzy score (`src/core/matching`) | Small catalogs; works with Bangla script; fully unit-testable |
| Widget | **Vanilla TS loader** (esbuild → `public/widget.js`) + **iframe** chat page | Style isolation from host sites; domain restriction via CSP |
| Tests | **Vitest** (unit/integration), **eval script** (golden conversations), **Playwright** (3–4 E2E tests, **run in GitHub Actions only** to spare the laptop) | Light locally, thorough in CI |
| CI | GitHub Actions | Free for public repos |
| Hosting (demo) | Vercel Hobby + Neon Free + Groq free | $0 (Hobby = non-commercial, fine for a portfolio) |

### Why no Python service? Why no vector DB? Why no local LLM?
- **Python:** the AI work is just HTTP calls to a model API. Nothing needs training or Python libraries.
- **Vector DB / RAG:** prices and stock are structured data. Exact database lookups are more correct than semantic search. FAQs are few and short, so keyword + fuzzy search with alternative phrasings is enough. pgvector stays a documented "future option".
- **Local LLM:** without a GPU, a 4-core laptop runs even small models slowly, and small models produce unreliable structured output. A free cloud tier is faster, and rule-based mode keeps everything working offline.

---

## 3. Folder structure (planned)

```text
shelftalk/
├─ prisma/                 schema.prisma, migrations/, seed.ts
├─ public/                 widget.js (built), demo images
├─ src/
│  ├─ app/
│  │  ├─ (auth)/           login, register
│  │  ├─ onboarding/       create store
│  │  ├─ app/              dashboard pages (overview, products, offers, delivery,
│  │  │                    knowledge, playground, conversations, analytics, widget, settings)
│  │  ├─ embed/[key]/      chat UI inside the iframe
│  │  ├─ demo/             fake "Deshi Pantry" storefront with the widget embedded
│  │  └─ api/widget/       config, chat (public)
│  ├─ core/                PURE TypeScript (no Next.js/Prisma imports)
│  │  ├─ money/  pricing/  delivery/  matching/  nlu/  engine/  validator/  templates/  districts/
│  │  └─ llm/              provider interface + OpenAI-compatible + none
│  ├─ server/              db client, repositories (tenant-scoped), auth, rate limit
│  ├─ components/          ui/ (shadcn), dashboard/, chat/ (shared by widget + playground)
│  └─ widget/              loader source (built by esbuild)
├─ eval/                   golden cases (YAML) + runner
├─ tests/                  integration + e2e
├─ docs/
└─ .env.example
```

An ESLint rule forbids `src/core` from importing Next.js, Prisma or `src/server`. That keeps the core pure and testable.

---

## 4. Multi-tenancy (data isolation)

Each **Store** is a tenant. Every tenant table has a `storeId` column.

1. **The tenant comes from the server:** dashboard → logged-in user → their store; widget → public key → store. A `storeId` sent by the client is never trusted.
2. **All data access goes through repository functions that require `storeId`** (`products.listForStore(storeId)`). ESLint forbids importing the Prisma client outside `src/server`.
3. Lookups by ID always include the store: `WHERE id = ? AND storeId = ?`.
4. **The AI never queries the database.** It receives only facts already fetched for that store.
5. **Test:** two seeded stores with overlapping product names; integration tests verify neither store can see or change the other's data (dashboard actions and widget API).

---

## 5. Conversation engine

### 5.1 Pipeline (application-controlled, not an "AI agent")

```mermaid
flowchart TD
  A["Customer message"] --> B["Guard: length ≤ 500, rate limit, clean text, detect language"]
  B --> C["Load conversation state + last 6 messages"]
  C --> N{"AI available?"}
  N -- yes --> N1["AI → JSON (intent, products, size, qty, district, budget)<br/>validated by Zod"]
  N -- "no / invalid JSON" --> N2["Rule-based NLU<br/>(keywords, regex, aliases, number parsing)"]
  N1 --> R["Resolve with context<br/>('the 1kg' → focused products)"]
  N2 --> R
  R --> M["Match products (aliases, BM25, fuzzy)"]
  M --> Q{"Result"}
  Q -- ambiguous --> Q1["Ask: which one? (chips)"]
  Q -- "not found" --> Q2["Honest not-found + suggestions"]
  Q -- found --> H["Deterministic handler<br/>stock · pricing · delivery · recommend · FAQ"]
  H --> FA["FACTS (typed JSON)"]
  FA --> P{"AI available?"}
  P -- yes --> P1["AI writes a short reply from FACTS only"]
  P -- no --> T["Template reply (en/bn)"]
  P1 --> V["Validator: every number / product / offer in reply ∈ FACTS"]
  V -- fail --> T
  V -- pass --> OUT["Reply text + cards (cards rendered from FACTS)"]
  T --> OUT
  Q1 --> OUT
  Q2 --> OUT
  OUT --> S["Save messages + trace, update state, record product mentions"]
```

**Why not let the AI call tools itself?** Tool-calling works well with large models but is unreliable with small or free models, and it is hard to guarantee correctness. Here the code controls the flow, so every number is traceable and the bot works even with no AI.

### 5.2 Conversation state (stored as JSON on the conversation)
`{ focusProductIds, focusVariantId, lastQuantity, district, language, pendingChoice: [{id,label,kind}], pendingIntent, pendingQuantity, pendingSize, lastIntent, failedTurns, escalated }` (type in `src/core/engine/types.ts`)
- A size or quantity without a product → apply it to the focused products.
- A reply like "2" or "the second one" → pick from `pendingChoice`.
- An answer to a clarifying question ("which size?") continues that question with the remembered quantity.
- A short follow-up keeps the last question type ("honey price?" → "and ghee?" is still a price question); a delivery question reuses the last district.
- Only the **last 6 messages** go to the AI, which keeps prompts small (free-tier friendly).

### 5.3 Deterministic services (`src/core`)
| Service | Rules |
|---|---|
| **money** | Integer paisa; format `৳1,450` |
| **pricing** | Check every active offer that matches (percent, bulk tier, bundle); compute the line price under each; **pick the lowest**; record why the others didn't apply; output calculation lines + conditions. Rules (implemented in `src/core/pricing`, ~99% covered): no stacking: each line gets its single best PERCENT/BULK_TIER offer; bulk tiers count quantity across **all** lines the offer covers; a bundle replaces item offers on the units it uses, and the engine compares "no bundle" with each complete bundle and keeps the lowest total; percentages are basis points, rounded half-up per line; ties go to the offer listed first; validity is checked in Asia/Dhaka time with an inclusive end day. Example S2: 3 × ৳520 honey with 10% off 3+ = ৳1,404 |
| **delivery** | District (en/bn names + spelling variants, e.g. Chittagong/Chattogram/চট্টগ্রাম) → zone → charge, days, COD, free threshold |
| **stock** | in stock / low stock / out of stock / not tracked |
| **matching** | Normalise (NFKC, Bangla digits) → Banglish/Bangla synonym groups + store aliases → IDF-weighted word match over name/aliases (brand at 0.3) with typo (Damerau ≤ 1–2) and prefix credit; ≥ 0.75 match, 0.45–0.75 ask, < 0.45 not found. A query whose words mostly name nothing in the store is "not found" (closest products shown). Index cached per store + `contentVersion` |
| **recommend** | Filter in-stock, ≤ budget, tag match; rank; max 3 |
| **faq** | IDF-weighted F1 against the title and each alternative phrasing (best one wins); ≥ 0.75 answers directly, 0.5–0.75 only when no other rule fits; policy pages by type, summarised from the opening paragraphs |

### 5.4 AI layer
```text
interface LlmProvider {
  generateJson<T>(system, messages, zodSchema): Promise<T>
  generateText(system, messages): Promise<string>
}
implementations: OpenAiCompatibleProvider (Groq default); no provider = rule-based
```
- Configured by env (`AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY`). Switching providers changes **config, not code**.
- Timeout (4 s per call, including one retry), then fallback to rule-based + templates.
- **Daily AI call cap** (stored in the DB) protects the free quota. When it is reached, the bot silently uses rule-based mode.
- At most **2 AI calls per message** (understand + phrase). Simple intents (delivery charge, stock) can skip the phrasing call.

### 5.5 Grounding validator
- Extracts numbers from the AI reply (`0–9` and Bangla `০–৯`, ৳/Tk/taka/টাকা).
- Each must exist in FACTS (prices, totals, quantities, %, days, sizes).
- Any catalog product or offer name mentioned must be in FACTS.
- Fail → template reply. The failure is logged in the trace (visible in the "Why?" panel).

---

## 6. Widget integration

```html
<script src="https://shelftalk-demo.vercel.app/widget.js" data-key="pk_xxx" async></script>
```

```mermaid
sequenceDiagram
  participant H as Store website
  participant L as widget.js
  participant A as ShelfTalk API
  participant E as /embed/[key] (iframe)
  H->>L: load script
  L->>A: GET /api/widget/config?key (CORS only for allowed domains)
  A-->>L: color, position, name
  L->>H: show launcher (Shadow DOM)
  H->>L: click
  L->>E: open iframe
  A-->>E: page with CSP frame-ancestors = allowed domains
  E->>A: POST /api/widget/chat {key, visitorId, conversationId?, text}
  A-->>E: {text, cards, quickReplies, language, conversationId, messageId}
```

| Topic | Decision |
|---|---|
| Store identity | Public key (random, non-secret) → store on the server |
| Domain restriction | CSP `frame-ancestors` (browser-enforced) + CORS allowlist on config; `localhost` allowed in dev |
| Visitor | Random `visitorId` in the iframe's localStorage; a conversation is accessible only with the matching visitorId |
| Chat API | Same origin as the iframe → no CORS needed |
| Abuse | Rate limit per visitor and per IP (hashed) + daily store limit |
| Size | Loader < 10 KB; chat UI loads only when opened |
| Mobile | Full-screen under 640 px |

---

## 7. Security checklist (portfolio-appropriate)

| Risk | Mitigation |
|---|---|
| Cross-store data leak | §4 rules + isolation tests |
| Prompt injection (customer or store content) | AI has no tools and no DB access; store content is passed inside a clearly marked DATA block as untrusted; validator blocks invented numbers; offers only from the DB |
| XSS | Bot text rendered as plain text; links only to the store's product URLs |
| Cost/abuse | Rate limits, message length limit, daily AI cap |
| Secrets | `.env` only (git-ignored); `.env.example` with placeholders; AI key never sent to the browser |
| Auth | Hashed passwords (Better Auth), HTTP-only cookies, login rate limit |
| Demo safety | `DEMO_MODE`: every store change refused in `storeAction()`, login API reduced to demo sign-in and sign-out, no shared password, visitors' chats kept apart, fictional data only |
| Input | Zod validation on every server action and API route |

---

## 8. Trade-offs we accept
- In-app search is limited to small catalogs (fine up to a few thousand products).
- Non-streaming replies (slightly slower feel; simpler and safer).
- Rate limiting via the database (fine for demo traffic).
- Bangla fluency depends on the cloud model; critical answers use templates.
- The demo depends on free tiers that can change, so rule-based mode is the safety net.
