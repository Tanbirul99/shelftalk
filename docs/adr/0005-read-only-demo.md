# 5. The public demo is read-only and needs no password

**Status:** accepted (2026-12-13)

**Context.** Anybody can open the demo's dashboard. With editing on, it would need regular resets and moderation. With a shared password, that password would be public.

**Decision.** `DEMO_MODE=true` turns a whole deployment into a showcase:
- One click opens the demo dashboard (`POST /api/auth/sign-in/demo`, which doesn't exist in normal installations).
- Every store change goes through one function on the server, `storeAction()`, which refuses it. Of the login system, only signing in to the demo and signing out still work.
- The seed script gives accounts random passwords unless the database is on the same computer, because the test passwords in this repository are public.
- Chats in the demo shop's widget are stored as test chats, so one visitor's messages are never shown to the next one.
- Reports count back from the newest invented chat, so they don't run empty after a month.

**Consequences.**
- No resets, no moderation, nothing to steal.
- A visitor can't see their own widget chat appear under Conversations. The Playground shows the same "Why?" panel instead.
- Offers in the demo data have dates relative to the day of seeding. Run the seed again now and then to refresh them.
