import "dotenv/config";
import { randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { expectAccessible, query, registerOwner } from "./helpers";

/** The owner's loop: a customer asks, the owner sees the gap, fills it, and the bot knows it. */
const email = `e2e-${randomBytes(5).toString("hex")}@shelftalk.test`;

test.afterAll(() => query(`DELETE FROM "user" WHERE email = $1`, [email]));

test("an unanswered question becomes an FAQ that the assistant uses", async ({ page }) => {
  await registerOwner(page, email, "Village Shop");

  await page.goto("/app/conversations");
  await expect(page.getByRole("heading", { name: "No conversations yet" })).toBeVisible();
  await page.goto("/app/analytics");
  await expect(page.getByRole("heading", { name: "No analytics yet" })).toBeVisible();

  // The store profile is part of the answers.
  await page.goto("/app/settings");
  await page.getByLabel("Phone (optional)").fill("not a number");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Enter a valid phone number")).toBeVisible();
  await page.getByLabel("Phone (optional)").fill("01711-222333");
  await page.getByLabel("Store name").fill("Village Grocery");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Store profile saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Store name")).toHaveValue("Village Grocery");
  const key = await page.getByText(/^pk_\w{24}$/).innerText();

  const visitorId = randomBytes(12).toString("hex");
  const ask = async (text: string) => {
    const response = await page.request.post("/api/widget/chat", {
      headers: { origin: "http://localhost:3100" },
      data: { key, visitorId, conversationId: null, text },
    });
    expect(response.status()).toBe(200);
    return JSON.stringify(await response.json());
  };
  expect(await ask("can I talk to a person?")).toContain("01711222333");
  expect(await ask("gift wrapping koren?")).not.toContain("Yes, for free");

  // Conversations: both chats, the reason for the answer, and "resolved".
  await page.goto("/app/conversations?status=escalated");
  const chat = page.getByRole("region", { name: "Conversation" });
  await expect(chat.getByText("can I talk to a person?")).toBeVisible();
  await chat.getByRole("button", { name: "Why?" }).click();
  const why = page.getByRole("dialog", { name: "Why this answer?" });
  await expect(why.getByText("ESCALATION")).toBeVisible();
  await page.keyboard.press("Escape");
  await chat.getByRole("button", { name: "Mark resolved" }).click();
  await expect(page.getByRole("link", { name: "Needs a person 0" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Resolved 1" })).toBeVisible();
  await page.getByRole("link", { name: "All 2" }).click();
  await expect(chat.getByText("gift wrapping koren?")).toBeVisible();
  await expectAccessible(page);

  // Analytics: the question is listed, and one click starts the FAQ.
  await page.goto("/app/analytics?days=7");
  await expect(page.getByText("2 replies from the assistant")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("link", { name: "Create FAQ" }).click();
  const form = page.getByRole("dialog", { name: "New FAQ" });
  await expect(form.getByLabel("Question", { exact: true })).toHaveValue("gift wrapping koren?");
  await form.getByLabel("Answer").fill("Yes, for free. Tell us on the phone.");
  await form.getByRole("button", { name: "Add FAQ" }).click();
  await expect(form).toBeHidden();
  await expect(page).toHaveURL(/\/app\/knowledge$/);

  expect(await ask("gift wrapping koren?")).toContain("Yes, for free");

  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Recent conversations" })).toBeVisible();
  await expectAccessible(page);
});
