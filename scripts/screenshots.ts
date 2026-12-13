/**
 * Takes the README pictures from a running demo (seeded, DEMO_MODE=true, AI_PROVIDER=none):
 * `npx tsx scripts/screenshots.ts [origin] [folder]`.
 */
import { mkdirSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";

const [origin = "http://localhost:3000", folder = "docs/images"] = process.argv.slice(2);

const DASHBOARD = {
  overview: "/app",
  products: "/app/products",
  "offer-editor": "/app/offers/dp-offer-honey-bulk",
  delivery: "/app/delivery",
  conversations: "/app/conversations?id=dp-conv-02",
  analytics: "/app/analytics",
  widget: "/app/widget",
};

/** A palette keeps each picture around 100 KB. */
const save = (name: string, picture: Buffer) =>
  sharp(picture).png({ palette: true, quality: 90 }).toFile(`${folder}/${name}.png`);

async function settled(page: Page) {
  // The main content has streamed in, and the fonts and pictures are there.
  await page.getByRole("heading", { level: 1 }).first().waitFor();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}

async function dashboard(browser: Browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${origin}/login`);
  await settled(page);
  await page.getByRole("button", { name: "Open the demo dashboard" }).click();
  await page.getByRole("heading", { name: /^Welcome/ }).waitFor();
  for (const [name, path] of Object.entries(DASHBOARD)) {
    await page.goto(origin + path);
    await settled(page);
    await save(name, await page.screenshot());
  }

  await page.goto(`${origin}/app/playground`);
  await settled(page);
  await page.getByRole("textbox").fill("3 packs of 500g mustard honey, how much?");
  await page.keyboard.press("Enter");
  await page.getByText("You save").first().waitFor();
  await page.waitForTimeout(500);
  await save("playground", await page.screenshot());
  await page.close();
}

/** Plays a conversation in the demo shop's widget and returns a picture after every step. */
async function conversation(
  browser: Browser,
  viewport: { width: number; height: number },
  questions: string[],
) {
  const page = await browser.newPage({ viewport });
  await page.goto(`${origin}/demo`);
  await settled(page);
  const frames = [await page.screenshot()];
  await page.getByRole("button", { name: /^Open chat/ }).click();
  const chat = page.frameLocator("shelftalk-widget iframe");
  const input = chat.getByRole("textbox");
  await input.waitFor();
  await page.waitForTimeout(600);
  frames.push(await page.screenshot());
  for (const [i, question] of questions.entries()) {
    await input.fill(question);
    frames.push(await page.screenshot());
    await input.press("Enter");
    // Each answer ends with the 👍 and 👎 buttons, whatever its language.
    await chat
      .locator("button[aria-pressed]")
      .nth(i * 2)
      .waitFor();
    await page.waitForTimeout(800);
    frames.push(await page.screenshot());
  }
  await page.close();
  return frames;
}

async function main() {
  mkdirSync(folder, { recursive: true });
  const browser = await chromium.launch({
    channel: process.platform === "win32" ? "msedge" : undefined,
  });
  await dashboard(browser);

  const desktop = await conversation(browser, { width: 1100, height: 760 }, [
    "Do you have honey?",
    "3 packs of 500g mustard honey, how much?",
    "Delivery to Rangpur?",
  ]);
  await sharp(desktop, { join: { animated: true } })
    .gif({ delay: [1200, 1200, ...desktop.slice(2).map((_, i) => (i % 2 ? 3200 : 900))], loop: 0 })
    .toFile(`${folder}/hero.gif`);
  await save("widget-price", desktop.at(-3)!);

  const phone = await conversation(browser, { width: 390, height: 844 }, [
    "মধু আছে?",
    "3 ta 500g sorisha modhu koto?",
  ]);
  await save("widget-phone", phone.at(-1)!);
  await browser.close();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1); // also closes the browser
});
