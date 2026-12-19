import assert from "node:assert/strict";
import { BASE_URL, watch } from "./helpers.mjs";

export default async function propertiesFlow(browser) {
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
  assert.equal(await page.locator(".props-kind").innerText(), "ARROW");
  const arrowSections = await page
    .locator(".props-sidebar [data-prop-section]")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-prop-section")));
  assert.deepEqual(arrowSections, [
    "stroke",
    "strokeWidth",
    "strokeStyle",
    "roughness",
    "arrowType",
    "arrowheads",
  ]);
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
  assert.equal(await page.locator(".props-kind").innerText(), "RECTANGLE");
  const shapeSections = await page
    .locator(".props-sidebar [data-prop-section]")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-prop-section")));
  assert.deepEqual(shapeSections, [
    "stroke",
    "background",
    "fill",
    "strokeWidth",
    "strokeStyle",
    "roughness",
    "edges",
  ]);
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
  assert.equal(await page.locator(".props-kind").innerText(), "TEXT");
  const textSections = await page
    .locator(".props-sidebar [data-prop-section]")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-prop-section")));
  assert.deepEqual(textSections, ["stroke", "fontFamily", "fontSize"]);
  assert.equal(await page.locator(".prop-label").first().innerText(), "TEXT COLOR");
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
