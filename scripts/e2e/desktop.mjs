import assert from "node:assert/strict";
import fs from "node:fs";
import { BASE_URL, count, hiddenInExcalidraw, waitForEditor, waitSaved, waitToast, watch } from "./helpers.mjs";

export default async function desktopFlow(browser) {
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
