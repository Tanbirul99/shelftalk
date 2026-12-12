# Project Status: ShelfTalk (working name)

> AI e-commerce customer-support chatbot, built as a **GitHub portfolio project**.
> **Last updated:** 2026-12-12

## Current state
| Item | Status |
|---|---|
| Plan | ✅ **v2 (portfolio edition) complete.** Lighter scope, laptop-friendly |
| Code | ✅ **Phase 1 (Foundation) done and verified** on 2026-12-12: lint, typecheck, 13 unit tests, production build; register → onboarding → dashboard → logout → login checked in the browser; second account gets its own store |
| Next action | Owner approves → `git init`, commit + tag v0.1.0 → Phase 2 (store data & business engine) on the owner's go-ahead |

## Dev machine (checked 2026-12-12)
12 GB RAM · Intel i5-8265U (4 cores) · Intel UHD 620 (no dedicated GPU) · Node 24 · npm 11 · Git · **PostgreSQL 18 running natively**. No Docker, no Ollama, no pnpm, and none are needed.

## Phases
| # | Phase | Status | Tag |
|---|---|---|---|
| 1 | Foundation (Next.js, auth, onboarding, dashboard shell, CI) | ✅ Done (not yet committed) | v0.1.0 |
| 2 | Store data & business engine (catalog, offers, delivery, KB, pricing tests) | ⬜ | v0.2.0 |
| 3 | Answer engine without AI + Playground + eval | ⬜ | v0.3.0 |
| 4 | AI layer (Groq, validator, memory) | ⬜ | v0.4.0 |
| 5 | Embeddable chat widget + `/demo` storefront | ⬜ | v0.5.0 |
| 6 | Conversations, analytics, deploy & showcase | ⬜ | v1.0.0 |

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

## Phase 1 notes
- **Session reads under Cache Components:** `src/server/dal.ts` wraps the session + store lookup in `'use cache: private'` (browser-only cache, never on the server), as the bundled Next.js guide recommends. Without it, Next's instant-navigation validation flagged the DB lookup on every dashboard page. Server Actions use the uncached `requireUserForAction()`.
- **Local test accounts** for manual checks live in `tests/fixtures/test-accounts.json` (fake `.test` emails only).
- **Known:** `npm audit` reports 3 high in `effect`, pulled in by the Prisma CLI (dev only). Fixing it means downgrading Prisma; revisit when Prisma 7.x patches it.

