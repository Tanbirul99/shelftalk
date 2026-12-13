/**
 * Websites that may show the widget. Stored as origins ("https://shop.com") and used in two
 * places the browser enforces: the CSP `frame-ancestors` of the chat page and the CORS
 * check of the widget config.
 */
export const MAX_DOMAINS = 10;

const HOSTNAME =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$|^\d{1,3}(?:\.\d{1,3}){3}$/;
const LOCAL = /^(?:localhost|127\.0\.0\.1)$/;

/** "shop.com/about" → "https://shop.com". Null when it isn't a website address. */
export function toOrigin(input: string): string | null {
  const text = input.trim().toLowerCase();
  if (!text || text.length > 200) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;
  // Only plain hostnames: the result goes into a response header.
  if (!LOCAL.test(url.hostname) && !HOSTNAME.test(url.hostname)) return null;
  return url.origin;
}

type Policy = {
  allowed: readonly string[];
  /** ShelfTalk's own origin: the demo store. */
  self: string;
  /** Any http://localhost port, so owners can try the snippet while developing. */
  allowLocalhost: boolean;
};

export function isOriginAllowed(origin: string, policy: Policy): boolean {
  if (toOrigin(origin) !== origin) return false; // also refuses "null"
  if (origin === policy.self || policy.allowed.includes(origin)) return true;
  return policy.allowLocalhost && /^http:\/\/localhost(?::\d+)?$/.test(origin);
}

/** Value for the CSP header of the embedded chat page. */
export function frameAncestors(policy: Omit<Policy, "self">): string {
  const origins = policy.allowed.filter((o) => toOrigin(o) === o);
  return [
    "frame-ancestors 'self'",
    ...origins,
    ...(policy.allowLocalhost ? ["http://localhost:*"] : []),
  ].join(" ");
}
