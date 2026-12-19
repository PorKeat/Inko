export const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3000";

export function watch(page, errors, external) {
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

export const count = (page) =>
  page.evaluate(
    () => window.__inkoApi?.getSceneElements().filter((el) => !el.isDeleted).length ?? -1,
  );

export async function waitForEditor(page, expectedCount) {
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

export const waitSaved = (page) =>
  page.waitForFunction(
    () => document.querySelector(".inko-editor-root")?.getAttribute("data-save-status") === "saved",
    null,
    { timeout: 8000 },
  );

export const waitToast = (page, text) =>
  page.waitForFunction(
    (needle) => document.querySelector(".inko-toast")?.textContent?.includes(needle),
    text,
    { timeout: 8000 },
  );

export async function hiddenInExcalidraw(page, selector) {
  return page.evaluate((sel) => {
    const nodes = Array.from(document.querySelectorAll(sel));
    if (nodes.length === 0) return true;
    return nodes.every((node) => {
      const style = getComputedStyle(node);
      return style.display === "none" || style.visibility === "hidden" || node.getClientRects().length === 0;
    });
  }, selector);
}
