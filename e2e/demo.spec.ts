import "dotenv/config";
import { expect, test } from "@playwright/test";
import { deleteTestChats, expectAccessible, widget } from "./helpers";

const BOT = "Deshi Pantry Assistant";

test.afterAll(deleteTestChats);

test("a customer asks about honey on the demo shop", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/");
  await page.getByRole("link", { name: "Try the demo shop" }).click();
  await expect(page.getByRole("heading", { name: "Mustard Flower Honey" })).toBeVisible();

  const w = widget(page, BOT);
  await expect(w.launcher).toBeVisible();
  await expect(w.frame).toHaveCount(0); // the chat loads only when it's opened
  await w.launcher.click();
  await expect(w.input).toBeFocused();

  await w.chat.getByRole("button", { name: "Do you have honey?" }).click();
  const products = w.chat.getByRole("list", { name: "Products" });
  await expect(products.getByText("Mustard Flower Honey", { exact: true })).toBeVisible();
  await expect(products.getByText("৳980")).toBeVisible();
  await expect(products.getByRole("link", { name: /Mustard Flower Honey/ })).toHaveAttribute(
    "href",
    /\/demo#dp-prod-mustard-honey$/,
  );

  // The conversation is remembered: "3" of which honey and size?
  await w.ask("3 packs of 500g mustard honey, how much?");
  await expect(w.log.getByText("Total", { exact: true })).toBeVisible();
  await expect(w.log.getByText("৳1,404").last()).toBeVisible();

  const helpful = w.chat.getByRole("button", { name: "Helpful", exact: true }).last();
  await helpful.click();
  await expect(helpful).toHaveAttribute("aria-pressed", "true");
  await expect(w.log.getByText("Thanks for the feedback")).toBeVisible();

  await w.chat.getByRole("button", { name: "Talk to a person" }).click();
  await expect(w.chat.getByRole("link", { name: /Call/ })).toHaveAttribute("href", /^tel:/);
  await expect(w.chat.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute(
    "href",
    /^https:\/\/wa\.me\/880/,
  );
  await expectAccessible(page);

  // Moving to another page of the shop keeps the chat.
  await page.reload();
  await w.launcher.click();
  await expect(w.log.getByText("Total", { exact: true })).toBeVisible();
  await w.chat.getByRole("button", { name: "Start again" }).click();
  await expect(w.log.getByText("Total", { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("works with the keyboard alone and answers in Bangla", async ({ page }) => {
  await page.goto("/demo");
  const w = widget(page, BOT);
  await w.launcher.focus();
  await page.keyboard.press("Enter");
  await expect(w.input).toBeFocused();

  await page.keyboard.type("রংপুরে ডেলিভারি চার্জ কত?");
  await page.keyboard.press("Enter");
  await expect(w.log.getByText("ক্যাশ অন ডেলিভারি", { exact: false }).last()).toBeVisible();
  await expect(w.chat.getByPlaceholder("আপনার প্রশ্ন লিখুন…")).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(w.panel).toBeHidden();
  await expect(w.launcher).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(w.panel).toBeVisible();
  await expect(w.input).toBeFocused();
});

test("fills the screen on a phone", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 375, height: 667 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto("/demo");
  const w = widget(page, BOT);
  await w.launcher.tap();
  await expect(w.input).toBeVisible();
  // Wait for the panel to finish sliding in.
  await expect.poll(() => w.panel.boundingBox()).toEqual({ x: 0, y: 0, width: 375, height: 667 });

  await w.ask("Do you have honey?");
  await expect(w.chat.getByRole("list", { name: "Products" })).toBeVisible();
  const overflow = await w.log.evaluate((log) => log.scrollWidth - log.clientWidth);
  expect(overflow).toBe(0);

  await w.chat.getByRole("button", { name: "Close chat" }).tap();
  await expect(w.panel).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("");
  const pageOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(pageOverflow).toBe(0);
  await context.close();
});

test("explains problems and lets the customer retry", async ({ page }) => {
  let answer: { status: number; error: string } | null = { status: 500, error: "server_error" };
  await page.route("**/api/widget/chat", (route) =>
    answer
      ? route.fulfill({ status: answer.status, json: { error: answer.error } })
      : route.continue(),
  );
  await page.goto("/demo");
  const w = widget(page, BOT);
  await w.launcher.click();
  await w.ask("Do you have honey?");
  await expect(w.log.getByRole("alert")).toContainText("Couldn't send.");

  answer = { status: 429, error: "too_fast" };
  const retry = w.chat.getByRole("button", { name: "Try again" });
  await retry.click();
  await expect(w.log.getByRole("alert")).toContainText("sending messages quickly");

  answer = null;
  await retry.click();
  await expect(w.chat.getByRole("list", { name: "Products" })).toBeVisible();
  await expect(w.log.getByRole("alert")).toHaveCount(0);
  // The question isn't repeated.
  await expect(w.log.getByText("Do you have honey?")).toHaveCount(1);
});
