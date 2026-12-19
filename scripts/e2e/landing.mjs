import assert from "node:assert/strict";
import { BASE_URL, count, watch } from "./helpers.mjs";

export default async function landingFlow(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  const external = [];
  watch(page, errors, external);

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.waitForSelector(".landing");
  await page.waitForTimeout(1700);

  assert.match(await page.title(), /Inko/);
  const text = await page.locator("body").innerText();
  assert.match(text, /Ideas, drawn/);
  assert.match(text, /in ink\./);
  assert.match(text, /Everything you need to think out loud/);
  assert.equal(await page.locator(".aurora-canvas").count(), 1);
  assert.equal(await page.locator(".feature-card").count(), 3);
  assert.equal(await page.locator(".hiw-step").count(), 3);
  assert.equal(await page.locator(".hiw-stage").count(), 1);
  assert.equal(await page.locator(".hero__actions a").first().getAttribute("href"), "/app");
  assert.equal(await page.locator(".hero__actions a").nth(1).getAttribute("href"), "/app?sample=1");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 1, `landing page overflows horizontally by ${overflow}px`);
  assert.equal(await page.locator(".dev-indicator").count(), 0);
  await page.screenshot({ path: ".shots/next-e2e-landing.png" });

  // Interactive "How it works" showcase: tabs swap the live preview scene.
  await page.locator("#how").scrollIntoViewIfNeeded();
  await page.waitForTimeout(1100);
  const tabOne = page.getByRole("tab", { name: /Open a blank page/i });
  const tabTwo = page.getByRole("tab", { name: /Pick a tool/i });
  const tabThree = page.getByRole("tab", { name: /Save it, share it/i });
  assert.equal(await tabOne.getAttribute("aria-selected"), "true");
  assert.equal(await page.locator('.hiw-scene.is-active[data-step="0"]').count(), 1);
  await tabTwo.click();
  await page.waitForTimeout(700);
  assert.equal(await tabTwo.getAttribute("aria-selected"), "true");
  assert.equal(await page.locator('.hiw-scene.is-active[data-step="1"]').count(), 1);
  await tabThree.click();
  await page.waitForTimeout(700);
  assert.equal(await tabThree.getAttribute("aria-selected"), "true");
  assert.equal(await page.locator('.hiw-scene.is-active[data-step="2"]').count(), 1);
  await tabOne.click();
  await page.waitForTimeout(700);
  await page.locator(".how-v2").screenshot({ path: ".shots/next-e2e-how.png" });
  assert.equal(
    await page.locator(".split-parent").count() >= 3,
    true,
    "SplitText heading should render on the how section",
  );

  // Footer credits link and lower sections render.
  assert.match(text, /The Inko design principle/);
  await page.locator(".site-footer").scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  await page.screenshot({ path: ".shots/next-e2e-landing-footer.png" });

  assert.deepEqual(external, [], "landing should make no external requests");
  assert.deepEqual(errors, [], "landing should have no console/page errors");
  await context.close();
  console.log("landing flow ✓  (Aurora + SplitText hero, Spotlight cards, GSAP sections, links)");
}
