import assert from "node:assert/strict";
import fs from "node:fs";
import { BASE_URL, count, waitForEditor, waitSaved, waitToast, watch } from "./helpers.mjs";

export default async function exportImportFlow(browser) {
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
