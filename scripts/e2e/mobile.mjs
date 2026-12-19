import assert from "node:assert/strict";
import { devices } from "playwright";
import { BASE_URL, count, hiddenInExcalidraw, watch } from "./helpers.mjs";

export default async function mobileFlow(browser) {
  const context = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await context.newPage();
  const errors = [];
  const external = [];
  watch(page, errors, external);

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.waitForSelector(".landing");
  await page.waitForTimeout(1500);
  const landingOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  assert.ok(landingOverflow <= 1, `mobile landing overflows by ${landingOverflow}px`);
  const heroCta = await page.locator(".hero__actions .glare-cta").first().boundingBox();
  assert.ok(heroCta && heroCta.height === 54 && heroCta.width > 250, "mobile CTA should be a full-width 54px button");
  await page.screenshot({ path: ".shots/next-e2e-mobile-landing.png" });

  // Mobile version of the interactive "How it works" showcase.
  await page.locator("#how").scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  const howMobile = await page.evaluate(() => {
    const stage = document.querySelector(".hiw-stage")?.getBoundingClientRect();
    const steps = document.querySelectorAll(".hiw-step").length;
    const dock = document.querySelector(".hiw-screen")?.getBoundingClientRect();
    return {
      stage: stage ? { left: stage.left, right: stage.right } : null,
      steps,
      screenHeight: dock?.height ?? 0,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  assert.equal(howMobile.steps, 3);
  assert.ok(howMobile.overflow <= 1, "mobile landing with how section should not overflow");
  assert.ok(howMobile.stage && howMobile.stage.left >= 0 && howMobile.stage.right <= 390);
  assert.ok(howMobile.screenHeight >= 300, "mobile how preview should keep a useful height");
  await page.getByRole("tab", { name: /Pick a tool/i }).click();
  await page.waitForTimeout(800);
  assert.equal(await page.locator('.hiw-scene.is-active[data-step="1"]').count(), 1);
  await page.locator(".how-v2").screenshot({ path: ".shots/next-e2e-mobile-how.png" });

  await page.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
  await page.waitForSelector(".onboarding__card");
  await page.waitForFunction(() => Boolean(window.__inkoApi), null, { timeout: 15000 });
  await page.waitForTimeout(900);

  const onboarding = await page.evaluate(() => {
    const rect = (el) => {
      const box = el.getBoundingClientRect();
      return { top: box.top, bottom: box.bottom, left: box.left, right: box.right };
    };
    const menu = document.querySelector(".canvas-menu-btn");
    const topRight = document.querySelector(".canvas-top-right");
    const card = document.querySelector(".onboarding__card");
    const dock = document.querySelector(".tool-dock");
    const primary = document.querySelector(".onboarding__primary");
    return {
      menu: rect(menu),
      topRight: rect(topRight),
      card: rect(card),
      dock: rect(dock),
      primary: rect(primary),
    };
  });
  assert.ok(onboarding.menu.top >= 0 && onboarding.menu.left >= 0 && onboarding.menu.right <= 390);
  assert.ok(onboarding.topRight.right <= 390 && onboarding.topRight.top >= 0);
  assert.ok(onboarding.card.top >= onboarding.menu.bottom, "onboarding card clears the top controls");
  assert.ok(onboarding.card.bottom <= onboarding.dock.top, "onboarding card clears the tool dock");
  assert.equal(await hiddenInExcalidraw(page, ".excalidraw .FixedSideContainer"), true);
  await page.screenshot({ path: ".shots/next-e2e-mobile-onboarding.png" });

  await page.getByRole("button", { name: /Explore a sample board/i }).click();
  await page.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 16, null, {
    timeout: 15000,
  });
  await page.waitForTimeout(1000);
  const sampleLayout = await page.evaluate(() => {
    const rect = (el) => {
      const box = el.getBoundingClientRect();
      return {
        top: box.top,
        bottom: box.bottom,
        left: box.left,
        right: box.right,
        width: box.width,
        height: box.height,
      };
    };
    const dock = document.querySelector(".tool-dock");
    const menu = document.querySelector(".canvas-menu-btn");
    const topRight = document.querySelector(".canvas-top-right");
    return {
      menu: rect(menu),
      topRight: rect(topRight),
      dock: rect(dock),
      dockOverflow: dock.scrollWidth - dock.clientWidth,
      toolCount: dock.querySelectorAll(".tool-btn").length,
      pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
      sidebarCount: document.querySelectorAll(".props-sidebar").length,
    };
  });
  assert.ok(sampleLayout.pageOverflow <= 1);
  assert.ok(sampleLayout.dock.left >= 0 && sampleLayout.dock.right <= 390 && sampleLayout.dock.bottom <= 664);
  assert.ok(sampleLayout.menu.top >= 0 && sampleLayout.topRight.right <= 390);
  assert.ok(sampleLayout.dockOverflow <= 1, `tool palette overflow ${sampleLayout.dockOverflow}px`);
  assert.equal(sampleLayout.toolCount, 12, "mobile toolbar keeps every tool visible");
  assert.equal(sampleLayout.sidebarCount, 0, "properties sidebar stays closed until requested");
  await page.screenshot({ path: ".shots/next-e2e-mobile-sample.png" });

  // Properties sidebar opens without covering the bottom toolbar and fits the viewport.
  await page.getByRole("button", { name: "Toggle properties sidebar" }).click();
  await page.waitForSelector(".props-sidebar");
  await page.waitForTimeout(300);
  const propsBox = await page.locator(".props-sidebar").boundingBox();
  assert.ok(
    propsBox &&
      propsBox.x >= 0 &&
      propsBox.x + propsBox.width <= 390 &&
      propsBox.y >= 60 &&
      propsBox.y + propsBox.height <= sampleLayout.dock.top,
    "mobile properties sidebar should fit above the toolbar",
  );
  await page.screenshot({ path: ".shots/next-e2e-mobile-props.png" });
  await page.getByRole("button", { name: "Close properties" }).click();
  await page.waitForSelector(".props-sidebar", { state: "detached" });

  // Drawer fits the phone viewport and closes cleanly.
  await page.getByRole("button", { name: "Open board menu" }).click();
  await page.waitForSelector(".board-drawer");
  await page.waitForTimeout(420);
  const drawer = await page.locator(".board-drawer").boundingBox();
  assert.ok(drawer && drawer.x >= 0 && drawer.x + drawer.width <= 390 && drawer.y + drawer.height <= 664);
  await page.screenshot({ path: ".shots/next-e2e-mobile-drawer.png" });
  await page.getByRole("button", { name: "Close menu" }).click();
  await page.waitForSelector(".board-drawer", { state: "detached" });

  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  await context.close();
  console.log("mobile flow ✓  (landing, onboarding clearance, 12-tool toolbar, properties sidebar, sample, drawer)");
}
