import "dotenv/config";
import { randomBytes } from "node:crypto";
import type { Server } from "node:http";
import { expect, test } from "@playwright/test";
import { expectAccessible, query, startShopSite, widget } from "./helpers";

/** A new shop owner sets up the widget and puts it on their own website. */
const run = randomBytes(5).toString("hex");
const email = `e2e-${run}@shelftalk.test`;
const servers: Server[] = [];

test.afterAll(async () => {
  for (const server of servers) server.close();
  await query(`DELETE FROM "user" WHERE email = $1`, [email]); // deletes the store too
});

test("the snippet works on an allowed website and nowhere else", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Your name").fill("E2E Owner");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(randomBytes(12).toString("base64url"));
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Store name").fill("Corner Shop");
  await page.getByRole("button", { name: "Create store" }).click();
  await expect(page).toHaveURL(/\/app$/);

  await page.goto("/app/widget");
  const name = page.getByLabel("Assistant name");
  await expect(name).toHaveValue("Corner Shop Assistant");
  await name.fill("Corner Helper");
  await page.getByRole("button", { name: "Yellow" }).click();
  await page.getByLabel("Suggested question 1").fill("What do you sell?");
  await page.getByLabel("Button position").selectOption("left");

  const websites = page.getByLabel("Allowed websites");
  await websites.fill("http://localhost:4100\nnot a website");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("“not a website” is not a website address.")).toBeVisible();
  await websites.fill("http://localhost:4100/some/page");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Widget saved")).toBeVisible();
  await expect(websites).toHaveValue("http://localhost:4100");
  await expectAccessible(page, "#main, main");
  await page.reload();
  await expect(name).toHaveValue("Corner Helper");

  const snippet = await page.getByLabel("Install code").innerText();
  expect(snippet).toMatch(
    /^<script src="http:\/\/localhost:3100\/widget\.js" data-key="pk_\w{24}" async><\/script>$/,
  );

  servers.push(await startShopSite(4100, snippet), await startShopSite(4101, snippet));

  // Allowed website.
  await page.goto("http://localhost:4100/");
  const w = widget(page, "Corner Helper");
  await expect(w.launcher).toBeVisible();
  await expect(w.launcher).toHaveCSS("background-color", "rgb(250, 204, 21)");
  expect((await w.launcher.boundingBox())!.x).toBe(20);
  await w.launcher.click();
  await w.chat.getByRole("button", { name: "What do you sell?" }).click();
  await expect(w.log.getByRole("button", { name: "Helpful", exact: true })).toBeVisible();

  // Another website with the same snippet: no button, and the chat page refuses the iframe.
  const warning = page.waitForEvent("console", (m) => m.text().includes("[ShelfTalk]"));
  await page.goto("http://localhost:4101/");
  expect((await warning).text()).toContain("can't start on http://localhost:4101");
  await expect(page.locator("shelftalk-widget")).toHaveCount(0);

  const key = /pk_\w+/.exec(snippet)![0];
  const refused = page.waitForEvent("console", (m) => m.text().includes("frame-ancestors"));
  await page.evaluate((src) => {
    const frame = document.createElement("iframe");
    frame.src = src;
    document.body.append(frame);
  }, `http://localhost:3100/embed/${key}`);
  await refused;

  // Calling the chat API from that website is refused too.
  const answered = await page.evaluate(
    (body) =>
      fetch("http://localhost:3100/api/widget/chat", { method: "POST", body }).then(
        () => true,
        () => false,
      ),
    JSON.stringify({ key, visitorId: "0123456789abcdef", conversationId: null, text: "hi" }),
  );
  expect(answered).toBe(false);
});

test("the dashboard can't be framed", async ({ request }) => {
  for (const path of ["/", "/login", "/app", "/app/widget", "/demo"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.headers()["content-security-policy"], path).toContain("frame-ancestors 'none'");
  }
  const unknown = await request.get("/embed/pk_doesnotexist");
  expect(unknown.headers()["content-security-policy"]).toContain("frame-ancestors 'self';");
  expect(await unknown.text()).toContain("This chat isn");
});
