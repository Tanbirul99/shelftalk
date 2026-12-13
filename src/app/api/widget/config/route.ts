import { findStoreByKey } from "@/server/repositories/stores";
import { mayEmbed, publicConfig, widgetError } from "@/server/widget";

/**
 * GET /api/widget/config?key=pk_… for the loader script. Browsers only let a website read the
 * answer when the CORS header names it, and that happens only for the store's own websites.
 */
export async function GET(request: Request) {
  const origin = request.headers.get("origin"); // missing on same-origin requests
  const store = await findStoreByKey(new URL(request.url).searchParams.get("key") ?? "");
  // Every answer depends on who asks.
  const vary = { Vary: "Origin" };
  if (!store) return widgetError(404, "unknown_key", vary);
  if (origin && !mayEmbed(store, origin)) return widgetError(403, "domain_not_allowed", vary);

  const { color, position, botName, language } = publicConfig(store);
  return Response.json(
    { color, position, botName, language },
    {
      headers: {
        ...vary,
        "Cache-Control": "private, max-age=60",
        ...(origin && { "Access-Control-Allow-Origin": origin }),
      },
    },
  );
}
