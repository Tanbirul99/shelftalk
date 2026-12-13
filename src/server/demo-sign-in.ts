import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { DEMO_STORE_ID, isDemoMode } from "@/server/demo-mode";
import { findStoreOwnerId } from "@/server/repositories/stores";

/**
 * POST /api/auth/sign-in/demo: opens the demo dashboard without a password, so a public demo
 * has no shared password to leak. Only exists while DEMO_MODE is on.
 */
export const demoSignIn = () =>
  ({
    id: "demo-sign-in",
    endpoints: {
      signInDemo: createAuthEndpoint("/sign-in/demo", { method: "POST" }, async (ctx) => {
        if (!isDemoMode()) throw new APIError("NOT_FOUND");
        const { internalAdapter } = ctx.context;
        const ownerId = await findStoreOwnerId(DEMO_STORE_ID);
        const user = ownerId && (await internalAdapter.findUserById(ownerId));
        if (!user) throw new APIError("NOT_FOUND", { message: "The demo has no data yet." });
        const session = await internalAdapter.createSession(user.id);
        await setSessionCookie(ctx, { session, user });
        return ctx.json({ ok: true });
      }),
    },
  }) satisfies BetterAuthPlugin;
