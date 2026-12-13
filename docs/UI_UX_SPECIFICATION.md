# UI / UX Specification (v2: Portfolio Edition)

> **Version:** 2.0 · **Date:** 2026-12-12 · Tailwind CSS + shadcn/ui + lucide icons + Recharts

## 1. Design direction
**Calm, trustworthy, precise.** The product promises correct numbers, so the UI should feel like a clean business tool (think Linear / Vercel / Stripe dashboards), not a toy chatbot.

Principles:
1. **Numbers first:** tabular figures, consistent `৳1,450`, clear stock badges.
2. **Show the reasoning:** a "Why?" trace wherever the bot answers. This is the signature feature.
3. **Every state designed:** empty, loading (skeletons), error (inline + retry).
4. **One primary action per page**, top-right.
5. **Bangla-ready:** layouts tolerate taller and longer Bangla text.

## 2. Design tokens
| Token | Value | Use |
|---|---|---|
| Primary | emerald-700 `#047857` (white text passes WCAG AA at all sizes; emerald-600 did not for 14px text) | Buttons, links, active nav |
| Neutral | zinc scale (bg white, muted zinc-100, border zinc-200, text zinc-950 / zinc-500) | Surfaces, text |
| Offer accent | amber-600 `#D97706` | Discount lines, offer badges |
| Success / Warning / Danger / Info | green-700 / yellow-700 / red-600 / blue-600 (AA as small text on white) | In stock / low stock / out of stock, errors / escalated |
| Fonts | **Inter** (UI), **Noto Sans Bengali** (Bangla), JetBrains Mono (code) | Via `next/font` (self-hosted, free) |
| Type scale | 24/32 page title · 18/28 section · 14/20 body · 12/16 labels; widget messages 15–16 px | |
| Spacing | 4 px grid; page padding 24 px (16 px mobile); card padding 20 px | |
| Radius | 8 px controls, 12 px cards, 16 px chat bubbles | |
| Theme | Light only for v1 (dark mode is a later polish item) | |

The widget brand color is chosen by the store. Text color on it switches automatically to keep AA contrast.

## 3. Navigation
```text
┌────────────────┬──────────────────────────────────────────────────┐
│ ShelfTalk      │  Page title                       [Primary action]│
│ Deshi Pantry   │  short description                                │
│                │ ──────────────────────────────────────────────── │
│ Overview       │                                                   │
│ CATALOG        │                 content                           │
│  Products      │                                                   │
│  Offers        │                                                   │
│  Delivery      │                                                   │
│  Knowledge     │                                                   │
│ ASSISTANT      │                                                   │
│  Playground    │                                                   │
│  Conversations │                                                   │
│  Analytics     │                                                   │
│  Widget        │                                                   │
│ ────────────── │                                                   │
│  Settings      │                                                   │
│  [user menu]   │                                                   │
└────────────────┴──────────────────────────────────────────────────┘
```
Sidebar 240 px; below 1024 px it collapses to icons; on mobile it becomes a slide-out sheet. Categories are managed inside the Products page (a tab), not as a separate menu item.

## 4. Pages (12 screens)

| Page | Layout and key elements | Empty state |
|---|---|---|
| **Login / Register** | Centred card; on the left (desktop) a product illustration and 3 value bullets; "Try the demo" button | — |
| **Onboarding** | One form: store name, phone, WhatsApp, default language; option "Load sample data" | — |
| **Overview** | Setup checklist (products · delivery · FAQs · widget · test in playground) with progress; 4 KPI cards; "Needs attention" (escalations, unanswered, out-of-stock demand); recent conversations | Checklist only |
| **Products** | Tabs: Products / Categories. Table: image, name+brand, category, price range, stock badge, status. Expandable variant rows with **inline price/stock edit** (saves on blur, toast). Search + filters. | "No products yet" + Add product / Load sample data |
| **Product editor** | Sections: Basics · Variants (table editor) · Details (description, ingredients, shelf life) · Matching (aliases, tags) · Media & links · Alternatives. Right side (desktop): a "How the bot shows it" ProductCard preview. Sticky Save bar. | — |
| **Offers** | List: name, type badge, applies to, discount summary, Active/Scheduled/Expired chip. Editor: type cards (Percent · Bulk tier · Bundle), type fields, scope, dates, conditions, **live PriceBreakdown preview** (pick variant + qty). Note: "Offers don't stack: the best one applies." | "Bulk discounts are what customers ask about most" + Create offer |
| **Delivery** | Zone cards (charge, days, COD, free-above, district count, default ribbon). Editor sheet with a district picker grouped by division (bilingual search). Coverage bar. Quick test: district + amount → charge. | "Use Bangladesh preset" button |
| **Knowledge** | Tabs: FAQs (list, editor with alternative phrasings) / Policies (cards per type: Missing / Published, Markdown editor). Warning: "The assistant quotes this text; instructions written here are ignored." | "Add the questions you answer every day" |
| **Playground** | Left: chat (the same components as the widget). Right: **Why? trace** (intent, entities, matched products with scores, offers considered and rejected with reasons, delivery zone, validator ✓/✗, AI or template, latency). Test prompt chips; Reset; "AI on / rule-based" toggle. | Suggested prompts |
| **Conversations** | Left list (filters: All / Escalated / Unresolved / Answered; search), right transcript with cards and a per-message "Why?" button; header actions: Mark resolved. | "No conversations yet: try the Playground or install the widget" |
| **Analytics** | Date range (7/30/90 days). KPI cards (conversations, automated answer rate, escalations, unanswered rate). Line chart (conversations/day). Bar chart (top intents). Tables: most-asked products · **out-of-stock demand** · unanswered questions [Create FAQ]. | Placeholder charts with "appears after first conversations" |
| **Widget** | Left: settings (color, bot name, welcome en/bn, suggestions, position, allowed domains). Right: **live preview**. Bottom: install snippet with copy button + short guides (WordPress, Shopify, HTML). | — |
| **Settings** | Store profile (name, contacts, hours, language), account | — |

## 5. Chat widget

```text
                                    ┌──────────────────────────────────┐
                                    │ (●) Deshi Pantry Assistant    ✕  │  header (brand color)
                                    ├──────────────────────────────────┤
                                    │ Hi! Ask me about products,       │
                                    │ prices, offers or delivery.      │
                                    │ [Organic honey?] [Delivery fee?] │  suggestion chips
                                    │                                  │
                                    │              1kg modhu ache? ▸   │  customer
                                    │ ◂ Yes! Our 1 kg honeys:          │  bot
                                    │ ┌──────────────────────────────┐ │
                                    │ │[img] Sundarban Wild Honey    │ │  product card
                                    │ │ 1 kg · ৳1,450  ~৳1,600~      │ │
                                    │ │ ● In stock          View →   │ │
                                    │ └──────────────────────────────┘ │
                                    │ [Price for 3?] [Talk to a human] │  quick replies
                                    ├──────────────────────────────────┤
     (💬) launcher 56 px            │ Type your question…         [➤]  │
                                    └──────────────────────────────────┘
                                      380 × 600 desktop · full-screen < 640 px
```

| Element | Behaviour |
|---|---|
| Launcher | Brand-color circle, bottom-right/left, keyboard focusable |
| Welcome + suggestions | From settings; chips hide after the first message |
| Product card | Image, name, variant, price, struck regular price, offer badge, stock badge, View link (opens the store's page); horizontal scroll when > 1 (max 5) |
| Price breakdown card | Lines (qty × price), discount (amber, with offer name), delivery (or a "Tell me your district" chip), **Total**, conditions |
| Clarification | Question + option chips |
| Human handoff | Card with Call and WhatsApp buttons + business hours |
| Feedback | 👍/👎 on bot messages |
| States | Typing dots (after 4 s: "Checking our catalog…"); network error → "Couldn't send. Retry"; rate limit → wait message; AI down → template answers (looks normal) |
| Mobile | Full-screen, safe-area padding, composer pinned above the keyboard |
| Accessibility | `role="log"` + `aria-live="polite"` for messages, Esc closes, visible focus, `lang` per message |
| Language | Detects Bangla script; UI strings in en/bn; prices shown as `৳1,450` |

The **same ProductCard and PriceBreakdown components** are used in the widget, the playground and the offer preview, so the owner sees exactly what customers see.

## 6. Before coding each page
A quick low-fidelity sketch (Excalidraw, free) for Overview, Products, Offers, Playground and the widget, made at the start of the phase that builds them.
