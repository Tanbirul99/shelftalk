import "server-only";
import { isOriginAllowed } from "@/core/widget/domains";
import { toLanguage, type WidgetConfig } from "@/core/widget/schema";
import type { WidgetStore } from "@/server/repositories/stores";

/** Public address of this installation, e.g. for the install snippet. */
export function appOrigin(): string {
  return new URL(process.env.APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000")
    .origin;
}

/** While developing, any http://localhost port may embed the widget without being listed. */
export const allowLocalhost = process.env.NODE_ENV !== "production";

export function mayEmbed(store: Pick<WidgetStore, "allowedDomains">, origin: string): boolean {
  return isOriginAllowed(origin, {
    allowed: store.allowedDomains,
    self: appOrigin(),
    allowLocalhost,
  });
}

export function publicConfig(store: WidgetStore): WidgetConfig {
  return {
    ...store.widgetSettings,
    publicKey: store.publicKey,
    storeName: store.name,
    language: toLanguage(store.defaultLanguage),
  };
}

const MAX_BODY = 4_000;

/**
 * Body of a widget POST, or null. The chat page calls from its own origin, so a browser on
 * any other website is refused here even if it knows the key.
 */
export async function readWidgetPost(request: Request): Promise<unknown> {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) return null;
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return null;
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export function widgetError(status: number, error: string, headers?: HeadersInit) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store", ...headers } });
}
