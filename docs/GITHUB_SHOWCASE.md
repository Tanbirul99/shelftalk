# GitHub Showcase Plan (v2)

> **Version:** 2.0 · **Date:** 2026-12-12
> **Goal:** a recruiter understands the project in **1 minute**, tries the live demo in **2**, and a developer runs it locally in **15**.

## 1. Repository identity
| Item | Plan |
|---|---|
| Name | `shelftalk` |
| Tagline | "AI shopping assistant for online stores that never invents a price." |
| Description | "Embeddable AI customer-support chatbot for e-commerce. Answers stock, price, offer and delivery questions from the store's real data. Prices are calculated by code, not by the LLM. Next.js · PostgreSQL · Prisma · shadcn/ui · provider-agnostic AI (Groq/Gemini/Ollama)." |
| Topics | `ai-chatbot` `ecommerce` `customer-support` `llm` `nextjs` `typescript` `postgresql` `prisma` `shadcn-ui` `multi-tenant` `chat-widget` `bangladesh` |
| License | MIT |
| Social preview | Widget price-breakdown card next to the "Why?" trace, with the tagline "Data decides. AI talks." |

⚠️ **No real brand names or logos** anywhere. The demo store is the fictional **Deshi Pantry**.

## 2. README outline
1. **Title + tagline + badges** (CI, license, TS, Next.js)
2. **Links:** Live demo · 2-min video · Docs
3. **Hero GIF:** "3 packs of 500g honey + delivery to Rangpur?" → price breakdown card
4. **Why this exists:** generic chatbots invent prices; this one calculates them
5. **Features grid:** grounded answers · context memory · offers engine · delivery zones · embeddable widget · "Why?" trace · analytics · works with or without AI
6. **How it works:** pipeline diagram (Mermaid) + "Data decides, AI talks" in 5 lines
7. **Screenshots** (2×3 grid)
8. **Try the demo:** URL, demo login, "things to ask" list
9. **Run locally:** Node + PostgreSQL, 4 commands, optional Groq key
10. **Architecture & decisions:** link to docs + 5 one-line decisions (router not agent, no vector DB, iframe widget, money in paisa, rule-based fallback)
11. **Quality:** tests + **eval table** (intent accuracy, numeric correctness 100%, ungrounded numbers 0), linking the reports
12. **Security:** tenant isolation, prompt-injection handling, rate limits
13. **Known limitations** and **Roadmap**
14. **Docs index** (all `/docs` files)

## 3. Demo strategy
- **Live:** `https://shelftalk-demo.vercel.app` (free subdomain).
  - `/demo`: the fictional storefront with the widget embedded, plus a hint bar of questions to try.
  - Dashboard: one click on `/login`, no password. **Read-only:** viewing, the playground and analytics work; edits are blocked server-side. So no nightly reset is needed ([why](adr/0005-read-only-demo.md)).
  - If the free AI quota runs out, the bot continues in rule-based mode (the playground shows a small note).
- **Video (2 min, captions, recorded with OBS):** customer flow on mobile (honey → 1 kg → 3 packs → Rangpur delivery) → out-of-stock alternatives → injection attempt refused → owner changes a price → bot uses the new price instantly → "Why?" trace → analytics out-of-stock demand → toggle AI off: still correct.

## 4. Screenshots (1440×900 dashboard, 390×844 mobile)
1. Widget with a price breakdown · 2. Mobile multi-turn product cards · 3. Playground with the "Why?" trace · 4. Products table with inline stock edit · 5. Offer editor with live preview · 6. Analytics with out-of-stock demand · 7. Delivery zones district picker · 8. Widget settings with install snippet

## 5. Docs in the repo
`README.md` · `docs/` (these planning docs) · `docs/adr/` (decision records) · `docs/eval/` (eval reports) · `.env.example` (every variable commented) · `CHANGELOG.md` · `LICENSE`

## 6. Checklist before v1.0
- [x] README with GIF, demo link, verified quick start (the demo needs no credentials)
- [x] Screenshots and hero GIF (`scripts/screenshots.ts` retakes them)
- [ ] 2-min video
- [x] Eval table with real numbers
- [x] ADRs for key decisions
- [x] `.env.example` complete; no secrets in git history
- [x] CI green; GitHub Release v1.0.0
- [x] Known limitations + roadmap
- [x] No real brands; demo works at phone size (real phones not tested yet)

## 7. Interview talking points
1. **Why not just RAG?** Prices/stock are structured, changing data, so code computes them; the AI only handles language.
2. **How do you stop invented prices?** The validator rejects any number not in the facts, with templates as fallback, and the eval proves it.
3. **How are stores isolated?** Server-side tenant, scoped repositories, isolation tests, and no DB access for the AI.
4. **Runs free?** Free tiers + rule-based mode; a provider-agnostic adapter means config, not code changes.
