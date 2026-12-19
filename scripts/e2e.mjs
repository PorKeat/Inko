import { launchChromium } from "./chromium.mjs";
import landingFlow from "./e2e/landing.mjs";
import desktopFlow from "./e2e/desktop.mjs";
import propertiesFlow from "./e2e/properties.mjs";
import linearEditingFlow from "./e2e/linear-editing.mjs";
import contextMenuFlow from "./e2e/context-menu.mjs";
import exportImportFlow from "./e2e/export-import.mjs";
import collabFlow from "./e2e/collab.mjs";
import mobileFlow from "./e2e/mobile.mjs";
import offlineFlow from "./e2e/offline.mjs";

const browser = await launchChromium();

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
  if (!onlyFlows || onlyFlows.has(name)) await flow(browser);
}
await browser.close();
console.log("All Inko Next.js e2e checks passed.");
