import "dotenv/config";
import { randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { expectAccessible, query } from "./helpers";

/** The public demo (DEMO_MODE=true): everybody can look, nobody can change anything. */
const origin = "http://localhost:3101";
const visitorId = randomBytes(12).toString("hex");
const question = `Do you have honey? ${visitorId}`;

test.afterAll(() => query(`DELETE FROM conversation WHERE "visitorId" = $1`, [visitorId]));

test("visitors can open the dashboard but not change it", async ({ page }) => {
  const post = (path: string, data: object = {}) =>
    page.request.post(`${origin}/api/auth${path}`, { data, headers: { origin } });

  // Nobody can register, use a password or touch the shared account.
  const account = { name: "X", email: `x-${visitorId}@shelftalk.test`, password: visitorId };
  for (const path of ["/sign-up/email", "/sign-in/email"]) {
    expect((await post(path, account)).status(), path).toBe(403);
  }
  expect((await post("/sign-in/demo")).status()).toBe(200);
  for (const path of [
    "/update-user",
    "/change-password",
    "/change-email",
    "/delete-user",
    "/revoke-sessions",
    "/revoke-other-sessions",
    "/sign-in/demo/../../update-user",
  ]) {
    expect((await post(path, { name: "Hacked" })).status(), path).toBe(403);
  }

  // Other visitors' sessions (with their addresses and tokens) stay hidden.
  const sessions = await page.request.get(`${origin}/api/auth/list-sessions`);
  expect(sessions.status()).toBe(403);

  await page.goto(`${origin}/app`);
  await expect(page.getByText("Live demo with a fictional store")).toBeVisible();
  await expectAccessible(page);

  // Saving is refused on the server, and nothing is stored.
  await page.goto(`${origin}/app/settings`);
  await page.getByLabel("Store name").fill("Hacked Pantry");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("This is a read-only demo")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Store name")).toHaveValue("Deshi Pantry");

  // The Playground still answers.
  await page.goto(`${origin}/app/playground`);
  await page.getByRole("textbox").fill("3 packs of 500g mustard honey, how much?");
  await page.keyboard.press("Enter");
  await expect(page.getByText("৳1,404").first()).toBeVisible();

  // A visitor's widget chat isn't shown to the next visitor.
  await page.goto(`${origin}/app/settings`);
  const key = await page.getByText(/^pk_\w{24}$/).innerText();
  const chat = await page.request.post(`${origin}/api/widget/chat`, {
    headers: { origin },
    data: { key, visitorId, conversationId: null, text: question },
  });
  expect(chat.status()).toBe(200);
  await page.goto(`${origin}/app/conversations?q=${visitorId}`);
  await expect(page.getByText(`No conversation mentions “${visitorId}”.`)).toBeVisible();
});

test("a normal installation has no password-free login", async ({ request }) => {
  const response = await request.post("/api/auth/sign-in/demo", {
    data: {},
    headers: { origin: "http://localhost:3100" },
  });
  expect(response.status()).toBe(404);
});
