# Changelog

## 1.0.0 (2026-12-13)

First public release, with a [live demo](https://shelftalk-demo.vercel.app/demo).

### Added
- **Conversations:** every customer chat with filters, search, the cards the customer saw, "Why?" for each answer, and "Mark resolved"
- **Analytics:** conversations per day, topics, most-asked products, out-of-stock demand, and unanswered questions that become an FAQ in one click
- **Overview:** the last 7 days, what needs attention and recent conversations
- **Settings:** store name, contact numbers and language can be edited
- **Public demo mode** (`DEMO_MODE=true`): read-only dashboard, opened without a password
- 60 invented conversations in the demo data, answered by the real engine

### Fixed
- The assistant crashed on product questions in a store without any products
- Searching for `%` or `_` listed everything
- Small coloured text and the button's hover colour are darker, for enough contrast
- `npm audit`: a patched version of a package used by the Prisma command line

## 0.5.0 (2026-12-13)
Embeddable chat widget, allowed websites, rate limits, the `/demo` shop and browser tests.

## 0.4.0 (2026-12-12)
AI layer for any OpenAI-compatible service, the validator, a daily AI cap and held-out evaluation cases.

## 0.3.0 (2026-12-12)
Answer engine without AI (English, Bangla, Banglish), conversation memory, the Playground with "Why?" and the evaluation script.

## 0.2.0 (2026-12-12)
Products, offers, delivery zones, knowledge base, the pricing and delivery engines, and demo stores.

## 0.1.0 (2026-12-12)
Accounts, store setup, the dashboard shell and CI.
