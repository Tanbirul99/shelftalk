# 1. A pipeline, not an agent

**Status:** accepted (2026-12-12)

**Context.** A common design lets the model call tools ("get price", "check stock") and decide the next step itself. It is flexible, but the model then decides whether to look something up, with which arguments, and how to combine the results.

**Decision.** The app runs fixed steps: read the message → match products → calculate → word the reply → check the reply. The AI fills in at most two of them: it reads the message when the rules are unsure, and it words the final reply. It has no tools and no database access.

**Consequences.**
- At most two AI calls per message, so cost and time are predictable.
- Every step works without AI, so the bot still answers when the AI is off, slow or out of quota.
- Each answer has a complete trace (the "Why?" panel).
- New kinds of questions need a new handler in code. The bot can't improvise.
