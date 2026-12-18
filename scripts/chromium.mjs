import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

/**
 * Launch Chromium with whatever executable is available:
 * env override → Playwright's expected browser → any cached headless shell.
 */
export function launchChromium(options = {}) {
  const explicit = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  if (explicit && existsSync(explicit)) {
    return chromium.launch({ ...options, executablePath: explicit });
  }

  let bundled;
  try {
    bundled = chromium.executablePath();
  } catch {
    bundled = null;
  }
  if (bundled && existsSync(bundled)) {
    return chromium.launch(options);
  }

  const roots = [
    join(homedir(), "Library/Caches/ms-playwright"),
    join(homedir(), ".cache/ms-playwright"),
  ];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    const versions = readdirSync(root)
      .filter((entry) => entry.startsWith("chromium_headless_shell-"))
      .sort()
      .reverse();
    for (const version of versions) {
      const candidates = [
        join(root, version, "chrome-headless-shell-mac-arm64/chrome-headless-shell"),
        join(root, version, "chrome-headless-shell-mac-x64/chrome-headless-shell"),
        join(root, version, "chrome-headless-shell-linux64/chrome-headless-shell"),
        join(root, version, "chrome-headless-shell-linux/chrome-headless-shell"),
      ];
      const found = candidates.find((candidate) => existsSync(candidate));
      if (found) return chromium.launch({ ...options, executablePath: found });
    }
  }

  return chromium.launch(options);
}
