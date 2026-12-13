import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/server/auth";
import { isDemoMode, READ_ONLY_MESSAGE } from "@/server/demo-mode";

const handler = toNextJsHandler(auth);

/**
 * Everybody shares the demo account, so a visitor may only sign in, sign out and read their own
 * session. Anything else could change the account or show other visitors' sessions.
 */
const DEMO_ALLOWED = new Set([
  "POST /api/auth/sign-in/demo",
  "POST /api/auth/sign-out",
  "GET /api/auth/get-session",
]);

const guarded = (handle: (request: Request) => Promise<Response>) => async (request: Request) => {
  const call = `${request.method} ${new URL(request.url).pathname}`;
  if (isDemoMode() && !DEMO_ALLOWED.has(call)) {
    return Response.json({ message: READ_ONLY_MESSAGE }, { status: 403 });
  }
  return handle(request);
};

export const GET = guarded(handler.GET);
export const POST = guarded(handler.POST);
