import assert from "node:assert/strict";
import { BASE_URL, count, waitSaved, watch } from "./helpers.mjs";

export default async function offlineFlow(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  const external = [];
  watch(page, errors, external);

  await page.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
  await page.waitForSelector(".onboarding__card");
  await page.waitForFunction(() => Boolean(window.__inkoApi), null, { timeout: 15000 });

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => {
        navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true });
        setTimeout(resolve, 4000);
      });
    }
  });
  // Give the worker a beat to finish caching the hashed Next chunks + fonts.
  await page.waitForTimeout(2200);
  await page.getByRole("button", { name: /Explore a sample board/i }).click();
  await page.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 16, null, {
    timeout: 15000,
  });
  await waitSaved(page);
  await page.waitForTimeout(900);

  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(window.__inkoApi), null, { timeout: 12000 });
  await page.waitForFunction(
    () => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 16,
    null,
    { timeout: 12000 },
  );
  assert.equal(await page.locator(".onboarding__card").count(), 0);
  await page.waitForTimeout(700);
  await page.screenshot({ path: ".shots/next-e2e-offline.png" });
  await context.setOffline(false);

  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  await context.close();
  console.log("offline flow ✓  (service worker shell + chunks + runtime fonts, board restored offline)");
}
