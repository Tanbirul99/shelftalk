import { NextResponse, type NextRequest } from "next/server";
import { frameAncestors } from "@/core/widget/domains";
import { findStoreByKey } from "@/server/repositories/stores";
import { allowLocalhost } from "@/server/widget";

/**
 * Tells browsers which websites may show a store's chat page in an iframe. A page can't set
 * its own response headers, so this runs before /embed/[key]. All other pages refuse framing
 * (see next.config.ts).
 */
export async function proxy(request: NextRequest) {
  const key = request.nextUrl.pathname.split("/")[2] ?? "";
  const store = await findStoreByKey(key);
  const response = NextResponse.next();
  response.headers.set(
    "Content-Security-Policy",
    `${frameAncestors({ allowed: store?.allowedDomains ?? [], allowLocalhost: allowLocalhost && !!store })}; object-src 'none'; base-uri 'self'`,
  );
  return response;
}

export const config = { matcher: "/embed/:key*" };
