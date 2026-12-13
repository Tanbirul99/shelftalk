/**
 * DEMO_MODE=true makes a whole deployment a read-only showcase: nobody can change store data or
 * register, everybody can open the demo dashboard, and visitors' widget chats stay out of the
 * Conversations and Analytics that the next visitor sees. Set it before building.
 */
export const isDemoMode = () => process.env.DEMO_MODE === "true";

/** The fictional shop created by `npm run db:seed` (prisma/seed.ts). */
export const DEMO_STORE_ID = "seed-store-deshi";

export const READ_ONLY_MESSAGE =
  "This is a read-only demo, so nothing was changed. Run ShelfTalk yourself to edit.";
