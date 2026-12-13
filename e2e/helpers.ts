import { randomBytes } from "node:crypto";
import { createServer, type Server } from "node:http";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { Client } from "pg";

/** Visitors created by this run, so their chats can be removed from the demo store. */
const visitors = new Set<string>();

export async function query(sql: string, args: unknown[]) {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    await db.query(sql, args);
  } finally {
    await db.end();
  }
}

export const deleteTestChats = () =>
  query(`DELETE FROM conversation WHERE "visitorId" = ANY($1)`, [[...visitors]]);

/** The chat button and the chat inside the iframe. Playwright looks into open shadow roots. */
export function widget(page: Page, botName: string) {
  page.on("request", (request) => {
    if (!request.url().endsWith("/api/widget/chat") || request.method() !== "POST") return;
    visitors.add((request.postDataJSON() as { visitorId: string }).visitorId);
  });
  const chat = page.frameLocator("shelftalk-widget iframe");
  return {
    launcher: page.getByRole("button", { name: `Open chat: ${botName}` }),
    frame: page.locator("shelftalk-widget iframe"),
    panel: page.getByRole("dialog", { name: botName }),
    chat,
    log: chat.getByRole("log"),
    input: chat.getByRole("textbox"),
    async ask(text: string) {
      await this.input.fill(text);
      await this.input.press("Enter");
    },
  };
}

/** Registers a new owner with an empty store and ends on the Overview page. */
export async function registerOwner(page: Page, email: string, store: string) {
  await page.goto("/register");
  await page.getByLabel("Your name").fill("E2E Owner");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(randomBytes(12).toString("base64url"));
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Store name").fill(store);
  await page.getByRole("button", { name: "Create store" }).click();
  await expect(page).toHaveURL(/\/app$/);
}

/** Accessibility problems that automatic checks can find (WCAG 2 A and AA). */
export async function expectAccessible(page: Page, include?: string) {
  // Half-faded messages would fail the contrast check.
  await expect(page.locator("[data-sonner-toast]")).toHaveCount(0);
  let axe = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]);
  if (include) axe = axe.include(include);
  const { violations } = await axe.analyze();
  expect(
    violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
  ).toEqual([]);
}

/** Somebody else's website: plain HTML on its own port, with styles that try to break things. */
export async function startShopSite(port: number, snippet: string): Promise<Server> {
  const html = `<!doctype html><html lang="en"><head><title>My shop</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>button { background: red !important; font-size: 40px; } iframe { display: none; } div { color: red; }</style>
</head><body><h1>My shop</h1><p>${"Rice and honey. ".repeat(600)}</p>${snippet}</body></html>`;
  const server = createServer((_, response) => {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(html);
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, resolve);
  });
  return server;
}
