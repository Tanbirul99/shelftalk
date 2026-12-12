import "server-only";
import { io } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/server/auth";
import { findStoreByOwner } from "@/server/repositories/stores";

/**
 * Data access layer: the only place pages and actions read the session.
 * Callers must render inside a <Suspense> boundary (Cache Components rule).
 */

export type CurrentUser = { id: string; name: string; email: string };

/**
 * Session + store lookup for the current request.
 *
 * `use cache: private` keeps the result in the user's browser only (never on the server),
 * so the server still re-checks the session on every render and Server Action, while the
 * per-session App Shell can be prefetched and dashboard navigations stay instant.
 * See node_modules/next/dist/docs/app/guides/authentication-with-cache-components.md.
 */
async function loadAccount() {
  "use cache: private";

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return null;
  }
  const { id, name, email } = session.user;
  const store = await findStoreByOwner(id);
  return { user: { id, name, email } satisfies CurrentUser, store };
}

/** React `cache` dedupes the lookup across components within one render. */
export const getAccount = cache(loadAccount);

/** Returns the signed-in user or redirects to /login. */
export async function requireUser(): Promise<CurrentUser> {
  const account = await getAccount();
  if (!account) {
    redirect("/login");
  }
  return account.user;
}

/** Returns the signed-in user and their store, or redirects to /login or /onboarding. */
export async function requireStore() {
  const account = await getAccount();
  if (!account) {
    redirect("/login");
  }
  if (!account.store) {
    redirect("/onboarding");
  }
  return { user: account.user, store: account.store };
}

/**
 * For page sections that read store data from the database (uncached).
 * `io()` tells Next.js that request-time I/O follows, so these reads (and the DB driver's
 * own crypto during connection) stay out of prerendering. Call inside a <Suspense> boundary.
 */
export async function requireStoreForData() {
  const context = await requireStore();
  await io();
  return context;
}

/**
 * Uncached session check for Server Actions and Route Handlers: always verifies the
 * session against the database before a mutation. Redirects to /login if signed out.
 */
export async function requireUserForAction(): Promise<CurrentUser> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }
  const { id, name, email } = session.user;
  return { id, name, email };
}

/** Uncached user + store check for Server Actions that change store data. */
export async function requireStoreForAction() {
  const user = await requireUserForAction();
  const store = await findStoreByOwner(user.id);
  if (!store) {
    redirect("/onboarding");
  }
  return { user, store };
}
