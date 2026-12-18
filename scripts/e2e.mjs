import assert from "node:assert/strict";
import fs from "node:fs";
import { devices } from "playwright";
import { launchChromium } from "./chromium.mjs";

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3000";
const browser = await launchChromium();

function watch(page, errors, external) {
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    const text = message.text();
    if (message.type() !== "error") return;
    if (text.includes("Permissions policy")) return;
    if (text.includes("WebGL")) return;
    // Excalidraw's bundled font-subsetting worker resolves to a file:// URL in
    // Next.js and logs this before falling back to the main thread. Exports
    // still complete correctly; the sample-board export flow verifies them.
    if (text.includes("Failed to use workers for subsetting")) return;
    if (text.includes("ERR_INTERNET_DISCONNECTED") || text.includes("ERR_FAILED")) return;
    errors.push(`console: ${text.slice(0, 300)}`);
  });
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (!["127.0.0.1", "localhost"].includes(url.hostname)) external.push(request.url());
  });
}

const count = (page) =>
  page.evaluate(
    () => window.__inkoApi?.getSceneElements().filter((el) => !el.isDeleted).length ?? -1,
  );

async function waitForEditor(page, expectedCount) {
  await page.waitForSelector(".inko-editor-root");
  await page.waitForFunction(() => Boolean(window.__inkoApi), null, { timeout: 15000 });
  if (typeof expectedCount === "number") {
    await page.waitForFunction(
      (n) => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === n,
      expectedCount,
      { timeout: 15000 },
    );
  }
}

const waitSaved = (page) =>
  page.waitForFunction(
    () => document.querySelector(".inko-editor-root")?.getAttribute("data-save-status") === "saved",
    null,
    { timeout: 8000 },
  );

const waitToast = (page, text) =>
  page.waitForFunction(
    (needle) => document.querySelector(".inko-toast")?.textContent?.includes(needle),
    text,
    { timeout: 8000 },
  );

async function hiddenInExcalidraw(page, selector) {
  return page.evaluate((sel) => {
    const nodes = Array.from(document.querySelectorAll(sel));
    if (nodes.length === 0) return true;
    return nodes.every((node) => {
      const style = getComputedStyle(node);
      return style.display === "none" || style.visibility === "hidden" || node.getClientRects().length === 0;
    });
  }, selector);
}

async function landingFlow() {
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

async function desktopFlow() {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  const page = await context.newPage();
  const errors = [];
  const external = [];
  watch(page, errors, external);

  await page.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
  await page.waitForSelector(".onboarding__card");
  await page.waitForFunction(() => Boolean(window.__inkoApi), null, { timeout: 15000 });
  await page.waitForTimeout(900);

  assert.equal(await page.locator(".onboarding__card").isVisible(), true);
  assert.equal(await page.locator(".canvas-menu-btn").isVisible(), true);
  assert.equal(await page.locator(".tool-dock").isVisible(), true);
  assert.equal(await page.locator(".tool-dock .tool-btn").count(), 12, "toolbar shows lock + 11 tools");
  assert.equal(await page.locator(".props-sidebar").count(), 0, "properties sidebar stays closed by default");
  assert.equal(await page.getByRole("button", { name: "Toggle properties sidebar" }).isVisible(), true);
  assert.equal(await page.getByRole("button", { name: "Share and collaborate" }).isVisible(), true);
  assert.equal(await page.locator(".corner-controls").isVisible(), true);
  assert.equal(await hiddenInExcalidraw(page, ".excalidraw .FixedSideContainer"), true);
  assert.equal(await hiddenInExcalidraw(page, ".excalidraw .App-menu_top"), true);
  assert.equal(await hiddenInExcalidraw(page, ".excalidraw .App-menu_bottom"), true);
  await page.screenshot({ path: ".shots/next-e2e-editor-onboarding.png" });

  // The sidebar holds the board title, save state, and actions.
  await page.getByRole("button", { name: "Open board menu" }).click();
  await page.waitForSelector(".board-drawer");
  await page.waitForTimeout(380);
  assert.equal(await page.locator(".drawer-title").inputValue(), "Untitled board");
  assert.match(await page.locator(".drawer-save").innerText(), /saved/i);
  assert.equal(await page.locator(".drawer-export").isVisible(), true);
  await page.screenshot({ path: ".shots/next-e2e-editor-sidebar.png" });
  await page.getByRole("button", { name: "Close menu" }).click();
  await page.waitForSelector(".board-drawer", { state: "detached" });

  // Start blank, draw an ellipse from the top toolbar.
  await page.getByRole("button", { name: /Start with a blank canvas/i }).click();
  await page.waitForSelector(".onboarding__card", { state: "detached" });
  await waitToast(page, "Blank canvas ready");

  await page.getByRole("button", { name: "Ellipse", exact: true }).click();
  await page.waitForTimeout(150);
  await page.mouse.move(930, 560);
  await page.mouse.down();
  await page.mouse.move(1090, 680, { steps: 10 });
  await page.mouse.up();
  await page.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 1);
  const first = await page.evaluate(() => {
    const el = window.__inkoApi.getSceneElements().filter((e) => !e.isDeleted)[0];
    return { type: el.type, stroke: el.strokeColor, bg: el.backgroundColor };
  });
  assert.equal(first.type, "ellipse");
  assert.equal(first.stroke, "#0B1D3F");
  assert.equal(first.bg, "#E7F1FF");

  // Style the selected shape from the properties sidebar.
  await page.getByRole("button", { name: "Toggle properties sidebar" }).click();
  await page.waitForSelector(".props-sidebar");
  assert.match(await page.locator(".props-head").innerText(), /1 element selected/);
  await page.getByRole("button", { name: "Coral", exact: true }).click();
  await page.getByRole("button", { name: "Butter", exact: true }).click();
  await page.waitForTimeout(250);
  const styled = await page.evaluate(() => {
    const el = window.__inkoApi.getSceneElements().filter((e) => !e.isDeleted)[0];
    return { stroke: el.strokeColor, bg: el.backgroundColor };
  });
  assert.equal(styled.stroke, "#EF4444");
  assert.equal(styled.bg, "#FFF3CC");
  await page.getByRole("button", { name: "Close properties" }).click();
  await page.waitForSelector(".props-sidebar", { state: "detached" });

  // Draw a second shape, then test Inko's undo/redo buttons.
  await page.getByRole("button", { name: "Rectangle", exact: true }).click();
  await page.mouse.move(1130, 560);
  await page.mouse.down();
  await page.mouse.move(1260, 670, { steps: 10 });
  await page.mouse.up();
  await page.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 2);
  await page.getByRole("button", { name: "Undo" }).click();
  await page.waitForTimeout(350);
  const afterUndo = await count(page);
  await page.getByRole("button", { name: "Redo" }).click();
  await page.waitForTimeout(350);
  const afterRedo = await count(page);
  assert.equal(afterUndo, 1);
  assert.equal(afterRedo, 2);

  // Rename the board from the sidebar; autosave and reload.
  await page.getByRole("button", { name: "Open board menu" }).click();
  await page.waitForSelector(".board-drawer");
  await page.locator(".drawer-title").fill("Launch map");
  await page.locator(".drawer-title").press("Tab");
  await waitSaved(page);
  await page.getByRole("button", { name: "Close menu" }).click();
  await page.waitForSelector(".board-drawer", { state: "detached" });
  await page.reload({ waitUntil: "networkidle" });
  await waitForEditor(page, 2);
  await waitSaved(page);
  await page.getByRole("button", { name: "Open board menu" }).click();
  await page.waitForSelector(".board-drawer");
  assert.equal(await page.locator(".drawer-title").inputValue(), "Launch map");
  await page.getByRole("button", { name: "Close menu" }).click();
  await page.waitForSelector(".board-drawer", { state: "detached" });
  assert.equal(await page.locator(".onboarding__card").count(), 0);
  assert.equal(await page.locator(".tool-dock .tool-btn").count(), 12);
  assert.equal(await page.locator(".props-sidebar").count(), 0);
  const persisted = await page.evaluate(() => {
    const el = window.__inkoApi.getSceneElements().filter((e) => !e.isDeleted)[0];
    return { stroke: el.strokeColor, bg: el.backgroundColor };
  });
  assert.equal(persisted.stroke, "#EF4444");
  assert.equal(persisted.bg, "#FFF3CC");

  // Export PNG via the custom modal.
  await page.getByRole("button", { name: "Export board" }).click();
  await page.waitForSelector(".export-modal");
  const [png] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Download PNG/i }).click(),
  ]);
  assert.equal(png.suggestedFilename(), "launch-map.png");
  await png.saveAs(".shots/next-e2e-export.png");
  assert.ok(fs.statSync(".shots/next-e2e-export.png").size > 2000, "PNG export should not be empty");
  await waitToast(page, "PNG image saved");
  await page.waitForSelector(".export-modal", { state: "detached" });

  // Export SVG via the Cmd/Ctrl+Shift+E shortcut.
  const mod = process.platform === "darwin" ? "Meta" : "Control";
  await page.keyboard.press(`${mod}+Shift+E`);
  await page.waitForSelector(".export-modal");
  const [svg] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Download SVG/i }).click(),
  ]);
  assert.equal(svg.suggestedFilename(), "launch-map.svg");
  await svg.saveAs(".shots/next-e2e-export.svg");
  assert.match(fs.readFileSync(".shots/next-e2e-export.svg", "utf8"), /<svg/);
  await page.waitForSelector(".export-modal", { state: "detached" });

  // Save an .excalidraw board file via the shortcut (used later for import).
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.keyboard.press(`${mod}+s`),
  ]);
  assert.equal(download.suggestedFilename(), "launch-map.excalidraw");
  const boardPath = ".shots/next-e2e-board.excalidraw";
  await download.saveAs(boardPath);
  const boardJson = JSON.parse(fs.readFileSync(boardPath, "utf8"));
  assert.equal(boardJson.type, "excalidraw");
  assert.equal(boardJson.elements.length, 2);
  assert.match(boardJson.source, /^http:\/\/127\.0\.0\.1/);

  // Cloud snapshot through the Next.js API, then reopen it from the cloud list.
  await page.getByRole("button", { name: "Open board menu" }).click();
  await page.waitForSelector(".board-drawer");
  await page.waitForTimeout(250);
  await page.locator(".drawer-item", { hasText: "Save to cloud" }).click();
  await waitToast(page, "Saved “Launch map” to cloud.");
  await page.locator(".drawer-item", { hasText: "Cloud boards" }).click();
  await page.waitForSelector(".cloud-card");
  assert.match(await page.locator(".cloud-card").first().innerText(), /Launch map/);
  assert.match(await page.locator(".cloud-card").first().innerText(), /2 elements/);
  await page.locator(".cloud-card button").first().click();
  await waitToast(page, "Opened “Launch map” from cloud.");
  await page.waitForSelector(".board-drawer", { state: "detached" });
  assert.equal(await page.locator(".board-drawer").count(), 0);
  await page.waitForTimeout(450);
  assert.equal(await count(page), 2);

  // Drawer reopens with the cloud-restored title; switch to dark theme + warm paper.
  await page.getByRole("button", { name: "Open board menu" }).click();
  await page.waitForSelector(".board-drawer");
  assert.equal(await page.locator(".drawer-title").inputValue(), "Launch map");
  await page.locator(".theme-switch").getByRole("button", { name: "Dark" }).click();
  await page.waitForFunction(() =>
    document.querySelector(".inko-editor-root")?.classList.contains("theme-dark"),
  );
  await page.getByRole("button", { name: "Warm paper" }).click();
  await page.getByRole("button", { name: "Close menu" }).click();
  await page.waitForTimeout(500);
  await waitSaved(page);
  await page.screenshot({ path: ".shots/next-e2e-editor-dark.png" });
  await page.reload({ waitUntil: "networkidle" });
  await waitForEditor(page, 2);
  await page.waitForFunction(() =>
    document.querySelector(".inko-editor-root")?.classList.contains("theme-dark"),
  );

  // Switch back to light, verify the restored title, then check the new-canvas guard.
  await page.getByRole("button", { name: "Open board menu" }).click();
  await page.waitForSelector(".board-drawer");
  assert.equal(await page.locator(".drawer-title").inputValue(), "Launch map");
  await page.locator(".theme-switch").getByRole("button", { name: "Light" }).click();
  await page.locator(".drawer-item", { hasText: "New canvas" }).click();
  await page.waitForSelector(".confirm-modal");
  await page.getByRole("button", { name: "Keep drawing" }).click();
  await page.waitForSelector(".confirm-modal", { state: "detached" });
  assert.equal(await count(page), 2);

  await page.getByRole("button", { name: "Open board menu" }).click();
  await page.locator(".drawer-item", { hasText: "New canvas" }).click();
  await page.getByRole("button", { name: "Start fresh" }).click();
  await page.waitForSelector(".onboarding__card");
  assert.equal(await count(page), 0);
  await waitForEditor(page, 0);
  await page.getByRole("button", { name: "Open board menu" }).click();
  await page.waitForSelector(".board-drawer");
  assert.equal(await page.locator(".drawer-title").inputValue(), "Untitled board");
  await page.getByRole("button", { name: "Close menu" }).click();
  await page.waitForSelector(".board-drawer", { state: "detached" });
  await page.waitForTimeout(300);
  await page.reload({ waitUntil: "networkidle" });
  await waitForEditor(page, 0);
  await page.waitForSelector(".onboarding__card");

  // Open the downloaded board through Inko's own picker.
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: /Open a file/i }).click(),
  ]);
  await chooser.setFiles(boardPath);
  await page.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 2);
  await page.waitForSelector(".onboarding__card", { state: "detached" });
  await waitSaved(page);
  await page.getByRole("button", { name: "Open board menu" }).click();
  await page.waitForSelector(".board-drawer");
  assert.equal(await page.locator(".drawer-title").inputValue(), "next-e2e-board");
  await page.getByRole("button", { name: "Close menu" }).click();
  await page.waitForSelector(".board-drawer", { state: "detached" });
  await page.reload({ waitUntil: "networkidle" });
  await waitForEditor(page, 2);

  // "?" opens Inko's own About sheet; Escape closes it.
  await page.keyboard.press("?");
  await page.waitForSelector(".about-modal");
  const about = await page.locator(".about-modal").innerText();
  assert.match(about, /ReactBits/);
  assert.match(about, /Next\.js/);
  assert.match(about, /not affiliated with Excalidraw/);
  await page.getByRole("button", { name: "Back to the canvas" }).click();
  await page.waitForSelector(".about-modal", { state: "detached" });
  await page.keyboard.press("?");
  await page.waitForSelector(".about-modal");
  await page.keyboard.press("Escape");
  await page.waitForSelector(".about-modal", { state: "detached" });

  assert.deepEqual(external, [], "editor should make no external requests");
  assert.deepEqual(errors, [], "editor should have no console/page errors");
  await context.close();
  console.log("desktop flow ✓  (token chrome, tools, styles, undo/redo, autosave, export, cloud, theme, import, about)");
}

async function mobileFlow() {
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

async function offlineFlow() {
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

async function contextMenuFlow() {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  const errors = [];
  const external = [];
  watch(page, errors, external);

  const selectedIds = () =>
    page.evaluate(() => {
      const map = window.__inkoApi.getAppState().selectedElementIds || {};
      return Object.keys(map).filter((id) => map[id]);
    });
  const setSelection = (ids) =>
    page.evaluate((ids) => {
      window.__inkoApi.updateScene({
        appState: {
          selectedElementIds: Object.fromEntries(ids.map((id) => [id, true])),
        },
      });
    }, ids);
  const openMenu = async (x = 1180, y = 300) => {
    await page.mouse.click(x, y, { button: "right" });
    await page.waitForSelector(".inko-ctx");
  };
  const closeMenu = async () => {
    await page.keyboard.press("Escape");
    await page.waitForSelector(".inko-ctx", { state: "detached" });
  };
  const runAction = async (action) => {
    await page.locator(`.inko-ctx [data-ctx-action="${action}"]`).click();
    await page.waitForSelector(".inko-ctx", { state: "detached" });
    await page.waitForTimeout(120);
  };

  await page.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
  await page.waitForSelector(".onboarding__card");
  await page.waitForFunction(() => Boolean(window.__inkoApi), null, { timeout: 15000 });
  await page.waitForTimeout(700);

  // The onboarding backdrop never shows a canvas menu or the browser menu.
  await page.mouse.click(60, 400, { button: "right" });
  await page.waitForTimeout(150);
  assert.equal(await page.locator(".inko-ctx").count(), 0, "onboarding backdrop has no canvas context menu");

  await page.getByRole("button", { name: /Explore a sample board/i }).click();
  await page.waitForFunction(
    () => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 16,
    null,
    { timeout: 15000 },
  );
  await page.waitForTimeout(1300);

  // Right-clicking an unselected shape selects it and opens Inko's own menu.
  assert.equal((await selectedIds()).length, 0);
  await page.mouse.click(415, 400, { button: "right" });
  await page.waitForSelector(".inko-ctx");
  await page.waitForTimeout(180);
  assert.equal(await page.locator(".inko-ctx").getAttribute("aria-label"), "Selection actions");
  assert.equal((await selectedIds()).length > 0, true, "right-clicking a shape selects it");
  const menuText = await page.locator(".inko-ctx").innerText();
  for (const label of [
    "Cut",
    "Copy",
    "Paste",
    "Wrap selection in frame",
    "Copy to clipboard as PNG",
    "Copy to clipboard as SVG",
    "Copy to clipboard as text",
    "Copy styles",
    "Paste styles",
    "Group selection",
    "Ungroup selection",
    "Arrange",
    "Duplicate",
    "Lock",
    "Delete",
  ]) {
    assert.match(menuText, new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), `menu includes ${label}`);
  }
  assert.equal(await page.locator('.inko-ctx [data-ctx-action="paste-styles"]').isDisabled(), true);
  assert.equal(await page.locator('.inko-ctx [data-ctx-action="group"]').isDisabled(), true);
  assert.equal(await page.locator('.inko-ctx [data-ctx-action="ungroup"]').isDisabled(), true);
  assert.equal(await hiddenInExcalidraw(page, ".excalidraw .context-menu"), true, "engine context menu stays hidden");
  await page.screenshot({ path: ".shots/next-e2e-context-menu.png" });
  await closeMenu();

  // Outside clicks dismiss the menu too.
  await openMenu();
  await page.mouse.click(240, 760);
  await page.waitForSelector(".inko-ctx", { state: "detached" });

  // Copy + paste a labeled container (shape + bound text = two elements).
  const initial = await page.evaluate(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted));
  const rects = initial.filter((el) => el.type === "rectangle");
  const rectA = rects[0];
  const rectB = rects[1];
  const texts = initial.filter((el) => el.type === "text");
  assert.ok(rectA && rectB && texts.length >= 2, "sample board has rectangles and text");

  await setSelection([rectA.id]);
  await page.waitForTimeout(100);
  await openMenu();
  await runAction("copy");
  const copiedPayload = await page.evaluate(async () => {
    try {
      const parsed = JSON.parse(await navigator.clipboard.readText());
      return parsed?.type === "excalidraw/clipboard" ? parsed.elements.length : 0;
    } catch {
      return 0;
    }
  });
  assert.equal(copiedPayload, 2, "copy writes shape + label to the system clipboard");
  await openMenu();
  await runAction("paste");
  let current = await page.evaluate(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted));
  assert.equal(current.length, 18, "paste adds the copied shape + its label");
  const pastedPrimary = (await selectedIds())[0];
  assert.notEqual(pastedPrimary, rectA.id);
  const pastedRect = current.find((el) => el.id === pastedPrimary);
  assert.equal(pastedRect.type, "rectangle");
  const pastedLabel = current.find((el) => el.containerId === pastedRect.id);
  assert.ok(pastedLabel && !pastedLabel.isDeleted, "bound label is remapped to the pasted shape");
  assert.notEqual(pastedRect.x, rectA.x);
  assert.notEqual(pastedRect.y, rectA.y);

  // Cut the pasted pair, then paste it back with fresh ids.
  await openMenu();
  await runAction("cut");
  assert.equal((await count(page)), 16, "cut removes the selected pair");
  await openMenu();
  await runAction("paste");
  assert.equal((await count(page)), 18);

  // Duplicate + Delete.
  await setSelection([rectB.id]);
  await page.waitForTimeout(100);
  await openMenu();
  await runAction("duplicate");
  assert.equal((await count(page)), 20, "duplicate adds a fresh shape + label pair");
  await openMenu();
  await runAction("delete");
  assert.equal((await count(page)), 18, "delete removes the selected pair");

  // Copy styles + paste styles.
  await setSelection([rectA.id]);
  await page.waitForTimeout(100);
  await openMenu();
  await runAction("copy-styles");
  await setSelection([rectB.id]);
  await page.waitForTimeout(100);
  await openMenu();
  assert.equal(await page.locator('.inko-ctx [data-ctx-action="paste-styles"]').isDisabled(), false);
  await runAction("paste-styles");
  current = await page.evaluate(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted));
  const rectBAfter = current.find((el) => el.id === rectB.id);
  assert.equal(rectBAfter.strokeColor, rectA.strokeColor);
  assert.equal(rectBAfter.backgroundColor, rectA.backgroundColor);
  assert.equal(rectBAfter.fillStyle, rectA.fillStyle);

  // Group + Ungroup.
  await setSelection([rectA.id, rectB.id]);
  await page.waitForTimeout(100);
  await openMenu();
  assert.equal(await page.locator('.inko-ctx [data-ctx-action="group"]').isDisabled(), false);
  await runAction("group");
  current = await page.evaluate(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted));
  const groupA = current.find((el) => el.id === rectA.id);
  const groupB = current.find((el) => el.id === rectB.id);
  assert.equal(groupA.groupIds.length, 1);
  assert.equal(groupA.groupIds[0], groupB.groupIds[0]);
  await openMenu();
  assert.equal(await page.locator('.inko-ctx [data-ctx-action="ungroup"]').isDisabled(), false);
  await runAction("ungroup");
  current = await page.evaluate(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted));
  assert.equal(current.find((el) => el.id === rectA.id).groupIds.length, 0);
  assert.equal(current.find((el) => el.id === rectB.id).groupIds.length, 0);

  // Arrange submenu: Send to back -> Bring to front.
  await setSelection([rectA.id]);
  await page.waitForTimeout(100);
  await openMenu();
  await page.getByRole("menuitem", { name: /Arrange/ }).click();
  await page.waitForSelector(".inko-ctx__submenu");
  await page.waitForTimeout(220);
  const arrangeBox = await page.locator(".inko-ctx").boundingBox();
  const flyoutBox = await page.locator(".inko-ctx__submenu").boundingBox();
  assert.ok(arrangeBox && arrangeBox.y >= 0 && arrangeBox.y + arrangeBox.height <= 900, "expanded Arrange menu stays in the viewport");
  assert.ok(
    flyoutBox &&
      flyoutBox.x >= 0 &&
      flyoutBox.y >= 0 &&
      flyoutBox.x + flyoutBox.width <= 1440 &&
      flyoutBox.y + flyoutBox.height <= 900,
    "Arrange flyout stays inside the viewport",
  );
  assert.ok(
    flyoutBox.x + flyoutBox.width <= arrangeBox.x + 12 ||
      flyoutBox.x >= arrangeBox.x + arrangeBox.width - 12,
    "Arrange opens as a separate side flyout instead of nested inline",
  );
  assert.equal(await page.locator(".inko-ctx__submenu.is-inline").count(), 0);
  await page.screenshot({ path: ".shots/next-e2e-context-arrange.png" });
  await runAction("send-back");
  current = await page.evaluate(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted));
  assert.equal(current[0].id, rectA.id, "Send to back moves the selection to the start of the z-order");
  await openMenu();
  await page.getByRole("menuitem", { name: /Arrange/ }).click();
  await page.waitForSelector(".inko-ctx__submenu");
  await runAction("bring-front");
  current = await page.evaluate(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted));
  assert.ok(
    current.findIndex((el) => el.id === rectB.id) < current.findIndex((el) => el.id === rectA.id),
    "Bring to front moves the selection above other shapes",
  );

  // Lock / Unlock.
  await openMenu();
  await runAction("lock");
  current = await page.evaluate(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted));
  assert.equal(current.find((el) => el.id === rectA.id).locked, true);
  await openMenu();
  assert.equal(await page.locator('.inko-ctx [data-ctx-action="lock"] .inko-ctx__label').innerText(), "Unlock");
  await runAction("lock");
  current = await page.evaluate(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted));
  assert.equal(current.find((el) => el.id === rectA.id).locked, false);

  // Wrap selection in frame.
  await setSelection([rectB.id]);
  await page.waitForTimeout(100);
  await openMenu();
  await runAction("wrap-frame");
  current = await page.evaluate(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted));
  const frames = current.filter((el) => el.type === "frame");
  assert.equal(frames.length, 1, "wrap creates one frame");
  assert.equal(current.find((el) => el.id === rectB.id).frameId, frames[0].id, "selected element belongs to the new frame");
  assert.equal(frames[0].name, "Frame");

  // Copy as text, SVG, and PNG to the system clipboard.
  await setSelection([texts[0].id]);
  await page.waitForTimeout(100);
  await openMenu();
  await runAction("copy-text");
  await waitToast(page, "Copied text to clipboard.");
  const clipText = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(clipText.replace(/\s+/g, " ").includes("Plan it in Inko"), "copied text matches the selected text element");
  await setSelection([rectA.id]);
  await page.waitForTimeout(100);
  await openMenu();
  await runAction("copy-svg");
  await waitToast(page, "Copied SVG image to clipboard.");
  const clipSvg = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(clipSvg, /^<svg/);
  assert.match(clipSvg, /viewBox=/);
  await openMenu();
  await runAction("copy-png");
  await waitToast(page, "Copied PNG image to clipboard.");
  const clipTypes = await page.evaluate(async () => {
    const items = await navigator.clipboard.read();
    return items.flatMap((item) => item.types);
  });
  assert.ok(clipTypes.includes("image/png"), "PNG clipboard item is available");

  // Empty-canvas menu: Paste / Select all / Fit / Export board…
  await setSelection([]);
  await page.waitForTimeout(120);
  await openMenu(1050, 760);
  const emptyActions = await page
    .locator(".inko-ctx [data-ctx-action]")
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-ctx-action")));
  assert.deepEqual(emptyActions, ["paste", "select-all", "fit", "export"]);
  await page.screenshot({ path: ".shots/next-e2e-context-canvas.png" });
  await runAction("select-all");
  current = await page.evaluate(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted));
  assert.equal((await selectedIds()).length, current.length, "Select all selects every live element");
  await setSelection([]);
  await page.waitForTimeout(120);
  await openMenu(1050, 760);
  await runAction("fit");
  await setSelection([]);
  await page.waitForTimeout(120);
  await openMenu(1050, 760);
  await runAction("export");
  await page.waitForSelector(".export-modal");
  await page.getByRole("button", { name: "Close export" }).click();
  await page.waitForSelector(".export-modal", { state: "detached" });

  // Clamp at the bottom-right corner.
  await page.mouse.click(1432, 892, { button: "right" });
  await page.waitForSelector(".inko-ctx");
  await page.waitForTimeout(220);
  const clamped = await page.locator(".inko-ctx").boundingBox();
  assert.ok(
    clamped &&
      clamped.x >= 0 &&
      clamped.y >= 0 &&
      clamped.x + clamped.width <= 1440 &&
      clamped.y + clamped.height <= 900,
    "context menu clamps inside the viewport",
  );
  await closeMenu();

  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  await context.close();
  console.log("context menu flow ✓  (cut/copy/paste, styles, group, arrange, lock, frame, clipboard PNG/SVG/text, canvas menu)");
}

async function exportImportFlow() {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  const page = await context.newPage();
  const errors = [];
  const external = [];
  watch(page, errors, external);

  await page.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
  await page.waitForSelector(".onboarding__card");
  await page.waitForFunction(() => Boolean(window.__inkoApi), null, { timeout: 15000 });
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: /Explore a sample board/i }).click();
  await page.waitForFunction(
    () => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 16,
    null,
    { timeout: 15000 },
  );
  await page.waitForTimeout(1000);

  // 1. Export PNG of the text-heavy sample through the top-right Export button.
  await page.getByRole("button", { name: "Export board" }).click();
  await page.waitForSelector(".export-modal");
  const [samplePng] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Download PNG/i }).click(),
  ]);
  assert.equal(samplePng.suggestedFilename(), "inko-sample-board.png");
  const samplePngPath = ".shots/next-e2e-sample-export.png";
  await samplePng.saveAs(samplePngPath);
  const pngBytes = fs.readFileSync(samplePngPath);
  assert.deepEqual(
    [...pngBytes.subarray(0, 8)],
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    "PNG export should have a valid signature",
  );
  assert.ok(pngBytes.readUInt32BE(16) > 100 && pngBytes.readUInt32BE(20) > 100, "PNG export should have real dimensions");
  await waitToast(page, "PNG image saved");
  await page.waitForSelector(".export-modal", { state: "detached" });

  // 2. Export SVG via the sidebar's primary Export board button.
  await page.getByRole("button", { name: "Open board menu" }).click();
  await page.waitForSelector(".board-drawer");
  await page.locator(".drawer-export").click();
  await page.waitForSelector(".export-modal");
  const [sampleSvg] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Download SVG/i }).click(),
  ]);
  assert.equal(sampleSvg.suggestedFilename(), "inko-sample-board.svg");
  const sampleSvgPath = ".shots/next-e2e-sample-export.svg";
  await sampleSvg.saveAs(sampleSvgPath);
  const svgText = fs.readFileSync(sampleSvgPath, "utf8");
  assert.match(svgText, /^<svg/);
  assert.match(svgText, /viewBox="0 0 \d+ \d+"/);
  assert.match(svgText, /<text/);
  assert.match(svgText, /Plan it in Inko/);
  assert.ok(svgText.length > 5000, "SVG export should embed fonts and content");
  await page.waitForSelector(".export-modal", { state: "detached" });

  // 3. Save a copy through the sidebar (JSON board file).
  await page.getByRole("button", { name: "Open board menu" }).click();
  await page.waitForSelector(".board-drawer");
  const [copyDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.locator(".drawer-item", { hasText: "Save a copy" }).click(),
  ]);
  assert.equal(copyDownload.suggestedFilename(), "inko-sample-board.excalidraw");
  const roundTripPath = ".shots/next-e2e-sample-roundtrip.excalidraw";
  await copyDownload.saveAs(roundTripPath);
  const copyJson = JSON.parse(fs.readFileSync(roundTripPath, "utf8"));
  assert.equal(copyJson.type, "excalidraw");
  assert.equal(copyJson.elements.filter((el) => !el.isDeleted).length, 16);
  assert.equal(
    copyJson.elements.some((el) => el.type === "text" && el.text === "Plan it in Inko"),
    true,
    "board file keeps sample text",
  );

  // 4. Clear to a fresh canvas, then import the board back from onboarding.
  await page.locator(".drawer-item", { hasText: "New canvas" }).click();
  await page.waitForSelector(".confirm-modal");
  await page.getByRole("button", { name: "Start fresh" }).click();
  await page.waitForSelector(".onboarding__card");
  await waitForEditor(page, 0);
  const [onboardingChooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: /Open a file/i }).click(),
  ]);
  await onboardingChooser.setFiles(roundTripPath);
  await page.waitForFunction(
    () => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 16,
    null,
    { timeout: 15000 },
  );
  await page.waitForSelector(".onboarding__card", { state: "detached" });
  assert.equal(
    await page.evaluate(() =>
      window.__inkoApi
        .getSceneElements()
        .some((el) => !el.isDeleted && el.type === "text" && el.text === "Plan it in Inko"),
    ),
    true,
  );
  await page.getByRole("button", { name: "Open board menu" }).click();
  await page.waitForSelector(".board-drawer");
  assert.equal(await page.locator(".drawer-title").inputValue(), "next-e2e-sample-roundtrip");

  // 5. Import the same board as a .inko file through the sidebar picker.
  const inkoPath = ".shots/next-e2e-sample-roundtrip.inko";
  fs.copyFileSync(roundTripPath, inkoPath);
  const [sidebarChooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.locator(".drawer-item", { hasText: "Open a file" }).click(),
  ]);
  await sidebarChooser.setFiles(inkoPath);
  await waitToast(page, "Opened next-e2e-sample-roundtrip.inko");
  await page.waitForFunction(
    () => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 16,
    null,
    { timeout: 15000 },
  );
  await page.waitForSelector(".board-drawer", { state: "detached" });
  await waitSaved(page);

  // 6. An unsupported file is rejected with a toast and keeps the current board.
  const badPath = ".shots/next-e2e-bad-import.excalidraw";
  fs.writeFileSync(badPath, "this is not a whiteboard file");
  await page.getByRole("button", { name: "Open board menu" }).click();
  await page.waitForSelector(".board-drawer");
  const [badChooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.locator(".drawer-item", { hasText: "Open a file" }).click(),
  ]);
  await badChooser.setFiles(badPath);
  await waitToast(page, "Couldn't open that file");
  assert.equal(await count(page), 16, "failed import keeps the current board");
  await page.getByRole("button", { name: "Close menu" }).click();
  await page.waitForSelector(".board-drawer", { state: "detached" });

  // 7. Re-export the imported board with Cmd/Ctrl+S and compare the round-trip.
  const mod = process.platform === "darwin" ? "Meta" : "Control";
  const [reDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.keyboard.press(`${mod}+s`),
  ]);
  const rePath = ".shots/next-e2e-sample-reexport.excalidraw";
  await reDownload.saveAs(rePath);
  const reJson = JSON.parse(fs.readFileSync(rePath, "utf8"));
  assert.equal(reJson.elements.filter((el) => !el.isDeleted).length, 16);
  assert.equal(reJson.appState.viewBackgroundColor, copyJson.appState.viewBackgroundColor);
  assert.equal(
    reJson.elements.some((el) => el.type === "text" && el.text === "Plan it in Inko"),
    true,
  );
  await page.waitForTimeout(500);
  await page.screenshot({ path: ".shots/next-e2e-sample-imported.png" });

  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  await context.close();
  console.log("export/import flow ✓  (sample PNG/SVG/JSON downloads, .excalidraw + .inko import, bad-file guard, re-export)");
}

async function propertiesFlow() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  const external = [];
  watch(page, errors, external);

  await page.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
  await page.waitForSelector(".onboarding__card");
  await page.waitForFunction(() => Boolean(window.__inkoApi), null, { timeout: 15000 });
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: /Start with a blank canvas/i }).click();
  await page.waitForSelector(".onboarding__card", { state: "detached" });

  // Toolbar exposes lock + 11 tools.
  const toolbarLabels = await page
    .locator(".tool-dock .tool-btn")
    .evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label")));
  assert.deepEqual(toolbarLabels, [
    "Lock selection",
    "Pan",
    "Select",
    "Rectangle",
    "Diamond",
    "Ellipse",
    "Arrow",
    "Line",
    "Draw",
    "Text",
    "Image",
    "Erase",
  ]);
  assert.equal(
    await page.getByRole("button", { name: "Lock selection", exact: true }).isDisabled(),
    true,
    "lock is disabled with an empty selection",
  );

  // Draw an arrow and reshape it from the properties sidebar.
  await page.getByRole("button", { name: "Arrow", exact: true }).click();
  await page.mouse.move(470, 300);
  await page.mouse.down();
  await page.mouse.move(690, 420, { steps: 8 });
  await page.mouse.up();
  await page.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 1);
  await page.getByRole("button", { name: "Toggle properties sidebar" }).click();
  await page.waitForSelector(".props-sidebar");
  assert.equal(await page.locator(".props-head span").innerText(), "1 element selected");
  await page.getByRole("button", { name: "Round arrow" }).click();
  await page.waitForTimeout(200);
  let arrow = await page.evaluate(() => {
    const el = window.__inkoApi.getSceneElements().find((item) => !item.isDeleted);
    return { roundness: el.roundness, elbowed: el.elbowed, points: el.points.length };
  });
  assert.equal(arrow.roundness?.type, 2);
  assert.equal(arrow.elbowed, false);
  await page.getByRole("button", { name: "Elbow arrow" }).click();
  await page.waitForTimeout(300);
  arrow = await page.evaluate(() => {
    const el = window.__inkoApi.getSceneElements().find((item) => !item.isDeleted);
    return { roundness: el.roundness, elbowed: el.elbowed, points: el.points.length };
  });
  assert.equal(arrow.elbowed, true);
  assert.equal(arrow.points, 4, "elbow arrows get orthogonal points");
  await page.getByRole("button", { name: "Sharp arrow" }).click();
  await page.waitForTimeout(250);
  arrow = await page.evaluate(() => {
    const el = window.__inkoApi.getSceneElements().find((item) => !item.isDeleted);
    return { roundness: el.roundness, elbowed: el.elbowed, points: el.points.length };
  });
  assert.equal(arrow.elbowed, false);
  assert.equal(arrow.points, 2);
  assert.equal(arrow.roundness, null);

  // Draw a rectangle and exercise every style section on the selection.
  await page.getByRole("button", { name: "Rectangle", exact: true }).click();
  await page.mouse.move(830, 500);
  await page.mouse.down();
  await page.mouse.move(1000, 620, { steps: 8 });
  await page.mouse.up();
  await page.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 2);
  await page.waitForTimeout(250);
  assert.equal(await page.locator(".props-head span").innerText(), "1 element selected");
  await page.locator('.prop-swatch:not(.prop-swatch--fill)[aria-label="Sky"]').click();
  await page.locator('.prop-swatch--fill[aria-label="Lilac"]').click();
  await page.getByRole("button", { name: "Hachure fill" }).click();
  await page.getByRole("button", { name: "Bold stroke width" }).click();
  await page.getByRole("button", { name: "Dashed line" }).click();
  await page.getByRole("button", { name: "Cartoonist" }).click();
  await page.getByRole("button", { name: "Sharp edges" }).click();
  await page.waitForTimeout(350);
  const rectEl = await page.evaluate(() => {
    const el = window.__inkoApi.getSceneElements().find((item) => item.type === "rectangle" && !item.isDeleted);
    return {
      stroke: el.strokeColor,
      bg: el.backgroundColor,
      fillStyle: el.fillStyle,
      strokeWidth: el.strokeWidth,
      strokeStyle: el.strokeStyle,
      roughness: el.roughness,
      roundness: el.roundness,
    };
  });
  assert.equal(rectEl.stroke, "#0EA5E9");
  assert.equal(rectEl.bg, "#F1F0FF");
  assert.equal(rectEl.fillStyle, "hachure");
  assert.equal(rectEl.strokeWidth, 4);
  assert.equal(rectEl.strokeStyle, "dashed");
  assert.equal(rectEl.roughness, 2);
  assert.equal(rectEl.roundness, null);

  // Draw text, restyle it from the sidebar, and verify measurements.
  await page.getByRole("button", { name: "Text", exact: true }).click();
  await page.mouse.click(1060, 300);
  await page.waitForTimeout(350);
  await page.keyboard.type("Hello Inko");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const el = window.__inkoApi.getSceneElements().find((item) => item.type === "text" && !item.isDeleted);
    window.__inkoApi.updateScene({ appState: { selectedElementIds: { [el.id]: true } } });
  });
  await page.waitForTimeout(250);
  assert.equal(await page.locator(".props-head span").innerText(), "1 element selected");
  await page.getByRole("button", { name: "Normal font" }).click();
  await page.getByRole("button", { name: "Extra large text" }).click();
  await page.waitForTimeout(350);
  const textEl = await page.evaluate(() => {
    const el = window.__inkoApi.getSceneElements().find((item) => item.type === "text" && !item.isDeleted);
    return {
      text: el.text,
      fontSize: el.fontSize,
      fontFamily: el.fontFamily,
      width: el.width,
      height: el.height,
    };
  });
  assert.equal(textEl.text, "Hello Inko");
  assert.equal(textEl.fontSize, 36);
  assert.equal(textEl.fontFamily, 2);
  assert.ok(textEl.width > 130 && textEl.height >= 44, "font change re-measures the text element");
  await page.screenshot({ path: ".shots/next-e2e-properties-sidebar.png" });

  // Toolbar lock toggles the selected element.
  await page.getByRole("button", { name: "Lock selection", exact: true }).click();
  await page.waitForFunction(() =>
    window.__inkoApi.getSceneElements().some((el) => !el.isDeleted && el.locked),
  );
  assert.equal(
    await page.getByRole("button", { name: "Unlock selection", exact: true }).getAttribute("aria-pressed"),
    "true",
  );
  await page.getByRole("button", { name: "Unlock selection", exact: true }).click();
  await page.waitForFunction(() =>
    !window.__inkoApi.getSceneElements().some((el) => !el.isDeleted && el.locked),
  );
  assert.equal(await page.getByRole("button", { name: "Lock selection", exact: true }).isVisible(), true);

  // Escape closes the properties sidebar.
  await page.keyboard.press("Escape");
  await page.waitForSelector(".props-sidebar", { state: "detached" });

  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  await context.close();
  console.log("properties flow ✓  (12-tool toolbar, sidebar edits for fill/stroke/width/style/sloppiness/edges/arrow/fonts, lock, Escape)");
}

async function collabFlow() {
  const contextA = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const contextB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();
  const errors = [];
  const external = [];
  watch(pageA, errors, external);
  watch(pageB, errors, external);

  // A starts a blank board and opens a live session.
  await pageA.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
  await pageA.waitForSelector(".onboarding__card");
  await pageA.waitForFunction(() => Boolean(window.__inkoApi), null, { timeout: 15000 });
  await pageA.waitForTimeout(500);
  await pageA.getByRole("button", { name: /Start with a blank canvas/i }).click();
  await pageA.waitForSelector(".onboarding__card", { state: "detached" });
  await pageA.getByRole("button", { name: "Rectangle", exact: true }).click();
  await pageA.mouse.move(500, 300);
  await pageA.mouse.down();
  await pageA.mouse.move(680, 420, { steps: 8 });
  await pageA.mouse.up();
  await pageA.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 1);
  const firstElement = await pageA.evaluate(() => {
    const el = window.__inkoApi.getSceneElements().find((item) => !item.isDeleted);
    return { id: el.id, type: el.type, stroke: el.strokeColor };
  });

  await pageA.getByRole("button", { name: "Share and collaborate" }).click();
  await pageA.waitForSelector(".share-popover");
  await pageA.getByLabel("Display name").fill("Alice");
  await pageA.getByRole("button", { name: "Start live session" }).click();
  await pageA.waitForSelector(".share-status.is-connected", { timeout: 10000 });
  await pageA.waitForTimeout(400);
  const inviteLink = await pageA.getByRole("textbox", { name: "Invite link" }).inputValue();
  assert.match(inviteLink, /\/app\?room=inko-[a-z0-9]+/);
  const roomCode = new URL(inviteLink).searchParams.get("room");
  assert.ok(roomCode);
  assert.equal(await pageA.getByRole("button", { name: "Share and collaborate" }).innerText(), "Live");
  await pageA.getByRole("button", { name: "Copy invite link" }).click();
  await waitToast(pageA, "Invite link copied");
  assert.equal(await pageA.evaluate(() => navigator.clipboard.readText()), inviteLink);
  await pageA.screenshot({ path: ".shots/next-e2e-collab-panel.png" });

  // B opens the invite link: it auto-joins and adopts the shared board.
  await pageB.goto(inviteLink, { waitUntil: "domcontentloaded" });
  await pageB.waitForFunction(() => Boolean(window.__inkoApi), null, { timeout: 15000 });
  await pageB.waitForFunction(
    () => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 1,
    null,
    { timeout: 12000 },
  );
  await pageB.waitForSelector(".onboarding__card", { state: "detached" });
  await pageB.waitForFunction(
    () => document.querySelector(".floating-share")?.textContent?.includes("Live"),
    null,
    { timeout: 8000 },
  );
  const bFirst = await pageB.evaluate(() => {
    const el = window.__inkoApi.getSceneElements().find((item) => !item.isDeleted);
    return { id: el.id, type: el.type };
  });
  assert.equal(bFirst.id, firstElement.id, "joiner adopts the room scene");
  assert.equal(bFirst.type, "rectangle");

  // A sees B's cursor and presence live.
  await pageA.keyboard.press("Escape");
  await pageA.waitForSelector(".share-popover", { state: "detached" });
  await pageB.mouse.move(900, 500);
  await pageB.mouse.move(960, 540, { steps: 5 });
  await pageA.waitForFunction(() => {
    const collaborators = Array.from(window.__inkoApi.getAppState().collaborators.values());
    return collaborators.length === 1 && Boolean(collaborators[0].pointer);
  }, null, { timeout: 8000 });
  const aCollab = await pageA.evaluate(() => {
    const collaborators = Array.from(window.__inkoApi.getAppState().collaborators.values());
    return { count: collaborators.length, hasPointer: Boolean(collaborators[0].pointer), username: collaborators[0].username };
  });
  assert.equal(aCollab.count, 1);
  assert.equal(aCollab.hasPointer, true);
  assert.ok(aCollab.username);

  // B renames itself, draws a second shape, and styles it from the sidebar.
  await pageB.getByRole("button", { name: "Share and collaborate" }).click();
  await pageB.waitForSelector(".share-popover");
  await pageB.getByLabel("Display name").fill("Bob");
  await pageB.keyboard.press("Escape");
  await pageB.waitForSelector(".share-popover", { state: "detached" });
  await pageA.waitForFunction(() => {
    const collaborators = Array.from(window.__inkoApi.getAppState().collaborators.values());
    return collaborators.some((collaborator) => collaborator.username === "Bob");
  }, null, { timeout: 8000 });

  await pageB.getByRole("button", { name: "Rectangle", exact: true }).click();
  await pageB.mouse.move(800, 350);
  await pageB.mouse.down();
  await pageB.mouse.move(960, 470, { steps: 8 });
  await pageB.mouse.up();
  await pageB.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 2);
  await pageA.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 2, null, { timeout: 8000 });
  const secondElementId = await pageA.evaluate((firstId) => {
    const el = window.__inkoApi.getSceneElements().find((item) => !item.isDeleted && item.id !== firstId);
    return el?.id ?? null;
  }, firstElement.id);
  assert.ok(secondElementId, "A receives B's new shape");

  await pageB.getByRole("button", { name: "Toggle properties sidebar" }).click();
  await pageB.waitForSelector(".props-sidebar");
  await pageB.waitForTimeout(200);
  await pageB.getByRole("button", { name: "Coral", exact: true }).click();
  await pageA.waitForFunction(
    (id) => window.__inkoApi.getSceneElements().some((el) => el.id === id && el.strokeColor === "#EF4444"),
    secondElementId,
    { timeout: 8000 },
  );

  // A styles the first shape; B receives it back (two-way sync).
  await pageA.getByRole("button", { name: "Toggle properties sidebar" }).click();
  await pageA.waitForSelector(".props-sidebar");
  await pageA.evaluate((id) => {
    window.__inkoApi.updateScene({ appState: { selectedElementIds: { [id]: true } } });
  }, firstElement.id);
  await pageA.waitForTimeout(250);
  await pageA.getByRole("button", { name: "Butter", exact: true }).click();
  await pageB.waitForFunction(
    (id) => window.__inkoApi.getSceneElements().some((el) => el.id === id && el.backgroundColor === "#FFF3CC"),
    firstElement.id,
    { timeout: 8000 },
  );
  await pageB.screenshot({ path: ".shots/next-e2e-collab-bob.png" });

  // A's share panel lists both participants.
  await pageA.getByRole("button", { name: "Close properties" }).click();
  await pageA.waitForSelector(".props-sidebar", { state: "detached" });
  await pageA.getByRole("button", { name: "Share and collaborate" }).click();
  await pageA.waitForSelector(".share-popover");
  await pageA.waitForFunction(
    () => document.querySelector(".share-popover")?.textContent?.includes("2 people in room"),
    null,
    { timeout: 8000 },
  );
  const panelText = await pageA.locator(".share-popover").innerText();
  assert.match(panelText, /Alice/);
  assert.match(panelText, /Bob/);
  await pageA.screenshot({ path: ".shots/next-e2e-collab-live.png" });
  await pageA.keyboard.press("Escape");
  await pageA.waitForSelector(".share-popover", { state: "detached" });

  // C joins the same room with the code from the share panel.
  const contextC = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pageC = await contextC.newPage();
  watch(pageC, errors, external);
  await pageC.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
  await pageC.waitForSelector(".onboarding__card");
  await pageC.waitForFunction(() => Boolean(window.__inkoApi), null, { timeout: 15000 });
  await pageC.waitForTimeout(500);
  await pageC.getByRole("button", { name: "Share and collaborate" }).click();
  await pageC.waitForSelector(".share-popover");
  await pageC.getByLabel("Room code").fill(roomCode);
  await pageC.getByRole("button", { name: "Join", exact: true }).click();
  await pageC.waitForFunction(
    () => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 2,
    null,
    { timeout: 10000 },
  );
  await pageC.waitForSelector(".onboarding__card", { state: "detached" });
  await pageC.waitForSelector(".share-status.is-connected", { timeout: 8000 });
  await pageA.waitForFunction(() => {
    const collaborators = Array.from(window.__inkoApi.getAppState().collaborators.values());
    return collaborators.length === 2;
  }, null, { timeout: 8000 });
  await contextC.close();

  // A leaves: URL is cleaned, cursors clear, board stays saved locally.
  await pageA.getByRole("button", { name: "Share and collaborate" }).click();
  await pageA.waitForSelector(".share-popover");
  await pageA.getByRole("button", { name: "Leave live session" }).click();
  await pageA.waitForSelector(".share-popover", { state: "detached" });
  await waitToast(pageA, "Left the live session");
  assert.equal(await pageA.getByRole("button", { name: "Share and collaborate" }).innerText(), "Share");
  assert.equal(new URL(pageA.url()).searchParams.get("room"), null);
  await pageA.waitForFunction(
    () => window.__inkoApi.getAppState().collaborators.size === 0,
    null,
    { timeout: 5000 },
  );
  assert.equal(await count(pageA), 2, "leaving a live session keeps the local board");

  assert.deepEqual(external, [], "collaboration stays same-origin");
  assert.deepEqual(errors, [], "collaboration should log no console/page errors");
  await contextA.close();
  await contextB.close();
  console.log("collaboration flow ✓  (share link, copy link, auto-join, presence + cursors, two-way scene sync, sidebar styling, room code, leave)");
}

async function linearEditingFlow() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  const external = [];
  watch(page, errors, external);

  const arrowState = () =>
    page.evaluate(() => {
      const appState = window.__inkoApi.getAppState();
      const elements = window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted);
      const arrow = elements.find((el) => el.type === "arrow");
      return {
        editingId: appState.editingLinearElement?.elementId ?? null,
        selectedIds: Object.keys(appState.selectedElementIds || {}).filter(
          (id) => appState.selectedElementIds[id],
        ),
        arrow: arrow
          ? {
              id: arrow.id,
              points: arrow.points.map((point) => [Math.round(point[0]), Math.round(point[1])]),
              x: Math.round(arrow.x),
              y: Math.round(arrow.y),
              start: arrow.startArrowhead,
              end: arrow.endArrowhead,
            }
          : null,
      };
    });

  await page.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
  await page.waitForSelector(".onboarding__card");
  await page.waitForFunction(() => Boolean(window.__inkoApi), null, { timeout: 15000 });
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: /Start with a blank canvas/i }).click();
  await page.waitForSelector(".onboarding__card", { state: "detached" });

  // Drawing an arrow automatically opens the multi-point editor.
  await page.getByRole("button", { name: "Arrow", exact: true }).click();
  await page.mouse.move(400, 250);
  await page.mouse.down();
  await page.mouse.move(700, 350, { steps: 8 });
  await page.mouse.up();
  await page.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 1);
  await page.waitForFunction(
    () => {
      const appState = window.__inkoApi.getAppState();
      const arrow = window.__inkoApi.getSceneElements().find((el) => el.type === "arrow" && !el.isDeleted);
      return Boolean(arrow) && appState.editingLinearElement?.elementId === arrow.id;
    },
    null,
    { timeout: 4000 },
  );
  let state = await arrowState();
  assert.equal(state.editingId, state.arrow.id, "arrow should open in flexible point-editing mode");

  // Drag the midpoint to bend the arrow and add a point.
  await page.mouse.move(520, 280, { steps: 4 });
  await page.mouse.move(550, 300, { steps: 6 });
  await page.waitForTimeout(120);
  await page.mouse.down();
  await page.mouse.move(560, 430, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  state = await arrowState();
  assert.equal(state.arrow.points.length, 3, "dragging the midpoint adds a vertex");

  // Drag the midpoint of the second segment to add another point.
  await page.mouse.move(612, 374, { steps: 4 });
  await page.mouse.move(638, 403, { steps: 6 });
  await page.waitForTimeout(160);
  await page.mouse.down();
  await page.mouse.move(720, 430, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  state = await arrowState();
  assert.equal(state.arrow.points.length, 4, "segment midpoints keep adding points");

  // Drag an existing vertex to move it.
  const secondPoint = [state.arrow.x + state.arrow.points[1][0], state.arrow.y + state.arrow.points[1][1]];
  await page.mouse.move(secondPoint[0] - 18, secondPoint[1] - 12, { steps: 4 });
  await page.mouse.move(secondPoint[0], secondPoint[1], { steps: 6 });
  await page.waitForTimeout(140);
  await page.mouse.down();
  await page.mouse.move(secondPoint[0] + 46, secondPoint[1] + 34, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const movedState = await arrowState();
  assert.ok(
    movedState.arrow.points[1][0] >= state.arrow.points[1][0] + 35 &&
      movedState.arrow.points[1][1] >= state.arrow.points[1][1] + 25,
    "dragging a vertex moves just that point",
  );
  assert.equal(movedState.editingId, state.arrow.id, "point editing stays active after moving a vertex");

  // Drag the body (away from point and midpoint handles) to move the whole arrow.
  const bodyState = await arrowState();
  const p0 = bodyState.arrow.points[0];
  const p1 = bodyState.arrow.points[1];
  const bodyX = bodyState.arrow.x + p0[0] + (p1[0] - p0[0]) * 0.3;
  const bodyY = bodyState.arrow.y + p0[1] + (p1[1] - p0[1]) * 0.3;
  await page.mouse.move(bodyX - 14, bodyY - 8, { steps: 4 });
  await page.mouse.move(bodyX, bodyY, { steps: 6 });
  await page.waitForTimeout(120);
  await page.mouse.down();
  await page.mouse.move(bodyX + 34, bodyY + 28, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const draggedState = await arrowState();
  assert.ok(
    Math.abs(draggedState.arrow.x - (bodyState.arrow.x + 34)) <= 3 &&
      Math.abs(draggedState.arrow.y - (bodyState.arrow.y + 28)) <= 3,
    "dragging the body moves the entire arrow",
  );
  assert.deepEqual(draggedState.arrow.points, bodyState.arrow.points, "moving the body keeps point geometry");

  // Arrowheads: put an arrowhead on the start so both ends have heads, then try triangle.
  await page.getByRole("button", { name: "Toggle properties sidebar" }).click();
  await page.waitForSelector(".props-sidebar");
  await page.waitForTimeout(250);
  await page.getByRole("button", { name: "Arrow start arrowhead" }).click();
  await page.waitForFunction(() => {
    const arrow = window.__inkoApi.getSceneElements().find((el) => el.type === "arrow" && !el.isDeleted);
    return arrow?.startArrowhead === "arrow" && arrow?.endArrowhead === "arrow";
  });
  await page.getByRole("button", { name: "Triangle end arrowhead" }).click();
  await page.waitForFunction(() => {
    const arrow = window.__inkoApi.getSceneElements().find((el) => el.type === "arrow" && !el.isDeleted);
    return arrow?.startArrowhead === "arrow" && arrow?.endArrowhead === "triangle";
  });
  state = await arrowState();
  assert.equal(state.arrow.start, "arrow");
  assert.equal(state.arrow.end, "triangle");
  assert.equal(await page.getByRole("button", { name: "Arrow start arrowhead" }).getAttribute("aria-pressed"), "true");
  assert.equal(await page.getByRole("button", { name: "Triangle end arrowhead" }).getAttribute("aria-pressed"), "true");
  await page.screenshot({ path: ".shots/next-e2e-linear-arrowheads.png" });

  // Switching arrow types while editing keeps flexible point editing available.
  const arrowId = state.arrow.id;
  await page.getByRole("button", { name: "Round arrow" }).click();
  await page.waitForFunction(
    (id) => window.__inkoApi.getAppState().editingLinearElement?.elementId === id,
    arrowId,
    { timeout: 4000 },
  );
  assert.equal((await arrowState()).editingId, arrowId, "round arrows stay in point-editing mode");
  await page.getByRole("button", { name: "Elbow arrow" }).click();
  await page.waitForTimeout(350);
  await page.getByRole("button", { name: "Round arrow" }).click();
  await page.waitForFunction(
    (id) => window.__inkoApi.getAppState().editingLinearElement?.elementId === id,
    arrowId,
    { timeout: 4000 },
  );
  assert.equal((await arrowState()).editingId, arrowId, "round arrows return to point-editing mode");
  await page.getByRole("button", { name: "Close properties" }).click();
  await page.waitForSelector(".props-sidebar", { state: "detached" });

  // Lines use the same flexible multi-point editor.
  await page.getByRole("button", { name: "Line", exact: true }).click();
  await page.mouse.move(400, 560);
  await page.mouse.down();
  await page.mouse.move(700, 650, { steps: 8 });
  await page.mouse.up();
  await page.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 2);
  await page.waitForFunction(
    () => {
      const appState = window.__inkoApi.getAppState();
      const line = window.__inkoApi.getSceneElements().find((el) => el.type === "line" && !el.isDeleted);
      return Boolean(line) && appState.editingLinearElement?.elementId === line.id;
    },
    null,
    { timeout: 4000 },
  );
  const lineBefore = await page.evaluate(() => {
    const appState = window.__inkoApi.getAppState();
    const line = window.__inkoApi.getSceneElements().find((el) => el.type === "line" && !el.isDeleted);
    return { id: line?.id ?? null, editingId: appState.editingLinearElement?.elementId ?? null, points: line?.points?.length ?? 0 };
  });
  assert.equal(lineBefore.editingId, lineBefore.id, "line should open in flexible point-editing mode");
  await page.mouse.move(520, 590, { steps: 4 });
  await page.mouse.move(550, 605, { steps: 6 });
  await page.waitForTimeout(140);
  await page.mouse.down();
  await page.mouse.move(560, 740, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const lineAfter = await page.evaluate(() => {
    const line = window.__inkoApi.getSceneElements().find((el) => el.type === "line" && !el.isDeleted);
    return { points: line?.points?.length ?? 0 };
  });
  assert.equal(lineAfter.points, 3, "line midpoint drag adds a point");

  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  await context.close();
  console.log("linear editing flow ✓  (auto point editor, repeated midpoint add, vertex move, body drag, arrowheads both ends, arrow types, line)");
}

const flows = [
  ["landing", landingFlow],
  ["desktop", desktopFlow],
  ["properties", propertiesFlow],
  ["linear", linearEditingFlow],
  ["context", contextMenuFlow],
  ["export", exportImportFlow],
  ["collab", collabFlow],
  ["mobile", mobileFlow],
  ["offline", offlineFlow],
];
const onlyFlows = process.env.E2E_ONLY
  ? new Set(process.env.E2E_ONLY.split(",").map((name) => name.trim()).filter(Boolean))
  : null;
for (const [name, flow] of flows) {
  if (!onlyFlows || onlyFlows.has(name)) await flow();
}
await browser.close();
console.log("All Inko Next.js e2e checks passed.");
