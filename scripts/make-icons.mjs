import { readFileSync, mkdirSync } from "node:fs";
import { launchChromium } from "./chromium.mjs";

const svg = readFileSync(new URL("../public/inko-mark.svg", import.meta.url), "utf8");
const outDir = new URL("../public/icons/", import.meta.url);
mkdirSync(outDir, { recursive: true });

const browser = await launchChromium();

async function render(name, size, innerSize) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(
    `<!doctype html><html><body style="margin:0;width:${size}px;height:${size}px;background:#050C1D;display:grid;place-items:center;overflow:hidden;">
      <div style="width:${innerSize}px;height:${innerSize}px;display:grid;place-items:center;">${svg.replace(/width="256" height="256"/, `width="${innerSize}" height="${innerSize}"`)}</div>
    </body></html>`,
  );
  await page.screenshot({ path: new URL(name, outDir).pathname, type: "png" });
  await page.close();
}

await render("inko-192.png", 192, 192);
await render("inko-512.png", 512, 512);
await render("inko-180.png", 180, 180);
await render("inko-maskable-512.png", 512, 372);
await browser.close();
console.log("icons generated");
