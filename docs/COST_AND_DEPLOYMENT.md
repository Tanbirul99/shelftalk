# Cost and Deployment (v2: Portfolio Edition)

> **Version:** 2.0 · **Date:** 2026-12-12 · **Budget: $0.** Free-tier limits were read on this date and **change often**, so re-check before relying on them.

## 1. Setups

| | **Local development** | **Public demo** | **Paid (only if a client wants it later)** |
|---|---|---|---|
| App | `npm run dev` | **Vercel Hobby** | Vercel Pro or a VPS |
| Database | **PostgreSQL 18 (already installed natively)** | **Neon Free** | Neon paid / managed Postgres |
| AI | **Groq free API key** *or* rule-based mode (no AI) | Groq free tier + rule-based fallback | Client's own API key |
| Cost | $0 | $0 | Pay-as-you-go |
| Laptop load | Light: Node + Postgres only. **No Docker, no local AI model.** | None | — |

## 2. Local setup (this machine: 12 GB RAM, i5-8265U, no GPU)

**Already installed:** Node 24, npm 11, Git, PostgreSQL 18 (service running).
**Nothing else is required.** pnpm, Docker and Ollama are **not needed**.

1. Create a database (one time), e.g. `shelftalk`, in PostgreSQL (pgAdmin or `psql`).
2. Copy `.env.example` → `.env` and fill in `DATABASE_URL` (your own Postgres password stays only in `.env`, which git ignores).
3. Optional AI: create a free Groq API key at console.groq.com and put it in `.env`. Without it, the bot runs in rule-based mode.
4. `npm install` → `npm run db:deploy` → `npm run db:seed` → `npm run dev`.

**Keeping the laptop light:** Playwright E2E tests run in GitHub Actions, not locally. The Next.js dev server uses roughly 1–1.5 GB RAM, and Postgres a few hundred MB.

### Settings (`.env.example`)
```dotenv
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/shelftalk"
BETTER_AUTH_SECRET="run: npx @better-auth/cli secret  (or any random 32+ chars)"
BETTER_AUTH_URL="http://localhost:3000"
APP_URL="http://localhost:3000"

# AI (optional). Leave AI_PROVIDER=none to run without AI.
AI_PROVIDER="openai_compatible"            # openai_compatible | none
AI_BASE_URL="https://api.groq.com/openai/v1"
AI_MODEL="openai/gpt-oss-120b"
AI_API_KEY=""
AI_DAILY_LIMIT="500"                       # AI calls per day, all stores together; 0 = no AI calls

DEMO_MODE="false"                          # true on the public demo: read-only dashboard
```

## 3. Free services and their limits (as read 2026-12-12)

| Service | Free tier | Limits that matter |
|---|---|---|
| **Vercel Hobby** | Free hosting for Next.js | **Non-commercial use only** (fine for a portfolio). Going over limits can pause the project (no bills). Function invocation allowance is shown inconsistently in the docs (100k vs 1M); the dashboard is authoritative. |
| **Neon Free** | 100 projects, 100 CU-hours/project/month, **1 GB storage/project**, 5 GB transfer | Scales to zero after 5 min idle, so the first request after idle is slower. Our data is a few MB. |
| **Groq (free plan)** | Rate-limited free access, no card needed at the time of research | Limits are per model; guides cite ~30 requests/min and ~1,000 requests/day, but figures conflict and changes are reported. Over the limit → HTTP 429 (no charge). Each message uses 1–2 calls. |
| **Gemini API (free tier)**, backup | Free Flash-class models via Google's OpenAI-compatible endpoint | Reported daily limits vary a lot (20–500 requests/day); free and paid data terms differ. |
| **GitHub + Actions** | Free for public repos | CI and E2E tests |

**Safety nets:** the daily AI cap (`AI_DAILY_LIMIT`) plus rule-based mode mean the demo **never breaks**. It just answers more plainly when the free AI quota runs out. Only fictional demo data is sent to free AI APIs.

## 4. Deploying the demo, step by step

You need a GitHub account with this repository, and free accounts at [Neon](https://neon.com) and [Vercel](https://vercel.com). Passwords, connection strings and keys belong only in Vercel's settings and in your own terminal, never in a file in this repository, an issue or a chat.

**1. Database (Neon).** Create a project: PostgreSQL 17 or newer, region *AWS Asia Pacific (Singapore)*. Under *Connect*, copy two connection strings: with *Connection pooling* on (for the app) and off (for step 2).

**2. Tables and demo data, once, from your computer.** Create a file `.env.neon` in the project folder (Git ignores it) with the string **without** pooling:

```bash
DATABASE_URL="paste the connection string here"
APP_URL="https://YOUR-PROJECT.vercel.app"
```

Then run these two commands. They use that file, so your local database isn't touched:

```powershell
node --env-file=.env.neon node_modules/prisma/build/index.js migrate deploy
node --env-file=.env.neon node_modules/tsx/dist/cli.mjs prisma/seed.ts
```

Don't shorten them to `node --env-file=.env.neon --run db:deploy`: that form ignores the file and uses your local database. The seed sees that the database isn't on your computer and gives the demo accounts random passwords.

**3. App (Vercel).** *Add New → Project*, import the repository, and choose the project name (it becomes `YOUR-PROJECT.vercel.app`). Before the first deployment, add these environment variables:

| Name | Value |
|---|---|
| `DATABASE_URL` | the connection string **with** pooling |
| `BETTER_AUTH_SECRET` | a new random string, not the one from your `.env`: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `BETTER_AUTH_URL` and `APP_URL` | `https://YOUR-PROJECT.vercel.app` |
| `DEMO_MODE` | `true` |
| `AI_PROVIDER` | `openai_compatible` (or `none` to start without AI) |
| `AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY`, `AI_DAILY_LIMIT` | as in `.env.example`, with your Groq key |

`vercel.json` runs the app in Singapore, next to the database.

If the name is taken, Vercel adds a suffix to the address. Then change the address under *Settings → Domains*, or put the real one in both variables, redeploy and repeat the seed. With a wrong address, signing out and the product pictures in the chat don't work.

**4. Check it.**
- `/demo`: the chat answers "3 packs of 500g mustard honey, how much?" with ৳1,404
- `/login`: one click opens the dashboard; saving something is refused
- Analytics shows 60 conversations
- The same on a phone

**Good to know**
- A new version is deployed on every push to `main`. After a push with a new migration, run the first command of step 2.
- Changing an environment variable needs a new deployment (`DEMO_MODE` is also read while building).
- Offers in the demo data have dates counted from the day of seeding. Run the seed again every few weeks to refresh them.
- To take the demo offline, delete or pause the project in Vercel.

**A normal installation** (your own store, not a showcase) works the same way without `DEMO_MODE` and without the seed: open `/register`.

## 5. If a client ever wants it (not part of this project)
Vercel Pro or a VPS (commercial use) + paid Postgres + the client's own AI key (they pay their provider directly). Cost per message ≈ ≤ 2 AI calls × ~1.5–2k tokens; ShelfTalk records latency and AI-vs-template use per message, so real usage can be measured.

## Sources
- Vercel Hobby plan: https://vercel.com/docs/plans/hobby
- Neon free plan limits: https://neon.com/faqs/free-plan-limits-and-quotas
- Groq rate limits: https://console.groq.com/docs/rate-limits
- Groq free plan (no charges): https://community.groq.com/t/do-i-get-charged-for-anything-on-the-groq-free-plan/832
- Gemini API rate limits: https://ai.google.dev/gemini-api/docs/rate-limits
- Docker local tool-calling evaluation (why small local models are unreliable): https://www.docker.com/blog/local-llm-tool-calling-a-practical-evaluation/
