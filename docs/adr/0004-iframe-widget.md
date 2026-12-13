# 4. The widget is a small loader and an iframe

**Status:** accepted (2026-12-13)

**Context.** The chat has to work on websites we don't control, with their own styles, scripts and security settings.

**Decision.** `widget.js` (about 4 KB, no framework) draws only the button, inside a Shadow DOM. The chat is a page of this app in an iframe, loaded on the first click.

**Consequences.**
- The shop's CSS can't break the chat, and the chat can't read the shop's page.
- The browser enforces the allowed websites through `frame-ancestors`.
- The chat calls its own origin, so the chat API needs no CORS.
- The iframe's storage can be cleared or blocked by the browser; then a visitor starts a new conversation.
- Shops with a strict content security policy have to allow our address for scripts and frames.
