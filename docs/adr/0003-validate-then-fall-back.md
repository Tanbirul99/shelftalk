# 3. Validate the AI's reply, then fall back

**Status:** accepted (2026-12-12)

**Context.** Telling a model "use only these numbers" reduces mistakes but doesn't prevent them.

**Decision.** Code checks every AI reply before the customer sees it: each amount, percentage and size must be in the facts and belong to the right product, names must exist, totals must be there, and promises such as "free" or "guaranteed" must come from the store. If one check fails, the customer gets the template answer. There is no second attempt.

**Consequences.**
- In the [evaluation](../eval/phase4-groq.md), no reply showed a number the engine had never said; 3 drafts were blocked.
- A true number can still mislead. Reading the replies by hand found "500 g costs ৳1,560" (the price of three), so a quote now has to state its quantity.
- The check is strict and sometimes rejects a harmless sentence. The template is plainer, but right.
