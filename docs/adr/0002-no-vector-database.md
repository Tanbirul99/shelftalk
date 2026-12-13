# 2. No vector database

**Status:** accepted (2026-12-12)

**Context.** "Chat with your data" projects usually embed documents and retrieve the most similar pieces. Similarity is a poor fit for a catalog: "500 g" and "1 kg" of the same honey are almost identical as text, and prices change.

**Decision.** Products, offers and zones stay in PostgreSQL tables and are looked up exactly. Names are matched in the app with rare-word weighting, aliases, Banglish spellings and typo tolerance. FAQs use the same word matching.

**Consequences.**
- Price and stock changes count from the next message; there is nothing to re-index.
- Matching is explainable: the trace shows a score per product.
- Nothing extra to host, which keeps the project at $0.
- The catalog is searched in memory, so this suits stores with up to a few thousand products.
- A question that shares no words with an FAQ isn't found. `pgvector` is the likely next step if that matters.
