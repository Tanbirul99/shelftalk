# ShelfTalk

> An embeddable AI shopping assistant for online stores that **never invents a price**.

ShelfTalk answers customer questions like *"Do you have 1kg honey? How much for 3? Delivery to Rangpur?"* from the store's real catalog, offers and delivery zones. **Code calculates every price, total and delivery charge. The AI only understands the question and words the answer.**

> 🚧 **Work in progress.** Phases 1–5 of 6 are done (store data, pricing engine, rule-based assistant, AI layer, chat widget); conversations, analytics and the public demo are next. [Eval: rules vs AI](docs/eval/phase4-groq.md). See [the roadmap](docs/DEVELOPMENT_ROADMAP.md) and [project status](PROJECT_STATUS.md).

## Why

Generic AI chatbots generate answers from text, so they can quote the wrong size, a stale price or a discount that doesn't exist. ShelfTalk treats prices and stock as **structured data**: a deterministic engine computes the answer and a validator blocks any AI reply containing a number that isn't in the store's data.

## Add it to a website

```html
<script src="https://your-shelftalk/widget.js" data-key="pk_…" async></script>
```

The script is under 5 KB and only draws the chat button. The chat loads in an iframe on the first click, and only on websites the store owner has allowed. To see it, start the app, run the seed and open `/demo`, a fictional shop with the widget installed.

## Features

- **Grounded answers:** availability, prices, bulk/combo offers, quantity totals, delivery charge by district
- **Multi-turn memory:** "Do you have honey?" → "What about the 1kg?"
- **Store owner dashboard:** products and variants, offers, delivery zones, FAQs and policies
- **Playground with a "Why?" trace** for every answer
- **Embeddable widget:** one `<script>` tag on any website
- **Analytics (planned):** most-asked products, out-of-stock demand, unanswered questions
- **Works with or without AI:** provider-agnostic (Groq, Gemini, OpenRouter, Ollama), with a rule-based fallback

## Tech stack

Next.js (App Router) · TypeScript · PostgreSQL · Prisma · Better Auth · Tailwind CSS · shadcn/ui · Zod · Vitest · Playwright

## Run locally

**Requirements:** Node.js 22+, PostgreSQL 15+ (no Docker or GPU needed).

```bash
git clone <this repo> shelftalk && cd shelftalk
npm install
cp .env.example .env          # then set DATABASE_URL and BETTER_AUTH_SECRET
npm run db:migrate            # creates the tables
npm run db:seed               # optional: two demo stores (see tests/fixtures/test-accounts.json)
npm run dev                   # http://localhost:3000
```

Create the database first, e.g. `psql -U postgres -c "CREATE DATABASE shelftalk;"`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run lint` | ESLint, including architecture rules (pure `src/core`, no DB access outside `src/server`) |
| `npm run typecheck` | Generate route types and run `tsc` |
| `npm test` | Unit + integration tests (Vitest; integration tests need `DATABASE_URL`) |
| `npm run test:coverage` | Tests with the coverage gate (≥ 90% on pricing, delivery, districts, money) |
| `npm run test:e2e` | Browser tests against the production build, without AI (run `npm run build` and `npm run db:seed` first). Uses the installed Edge on Windows; elsewhere run `npx playwright install chromium` once |
| `npm run build:widget` | Build the website loader `public/widget.js` (part of `dev` and `build`; fails above 10 KB) |
| `npm run db:migrate` | Create/apply database migrations |
| `npm run db:seed` | Build the Deshi Pantry and Green Leaf Organics demo stores (safe to re-run) |
| `npm run eval` | Run the golden conversations through the rule-based engine and write `docs/eval/phase3-rule-based.md` (`-- --check` fails on a broken gate) |
| `npm run eval:ai` | Run all cases with and without AI, using the AI settings in `.env`, and write `docs/eval/phase4-groq.md`. Answers are cached, so it can continue after a free-tier limit |
| `npm run db:studio` | Browse the database |

## Project structure

```text
prisma/              database schema, migrations and demo seed
src/app/             routes: landing, auth, onboarding, dashboard (/app), chat page (/embed), demo shop (/demo), api/widget
src/core/            pure business logic (no framework or DB imports)
src/server/          database client, auth, data access layer, repositories
src/components/      UI (shadcn/ui), dashboard, chat and widget components
src/widget/          the loader script that shops embed
e2e/                 browser tests
docs/                planning: requirements, architecture, database, UI, roadmap
```

## Documentation

[Market research](docs/MARKET_RESEARCH.md) · [Requirements](docs/PRODUCT_REQUIREMENTS.md) · [Architecture](docs/TECHNICAL_ARCHITECTURE.md) · [Database](docs/DATABASE_DESIGN.md) · [UI/UX](docs/UI_UX_SPECIFICATION.md) · [Roadmap](docs/DEVELOPMENT_ROADMAP.md) · [Cost & deployment](docs/COST_AND_DEPLOYMENT.md) · [Showcase plan](docs/GITHUB_SHOWCASE.md)

## License

[MIT](LICENSE)
