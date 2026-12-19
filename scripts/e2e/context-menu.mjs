import assert from "node:assert/strict";
import { BASE_URL, count, hiddenInExcalidraw, waitToast, watch } from "./helpers.mjs";

export default async function contextMenuFlow(browser) {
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
