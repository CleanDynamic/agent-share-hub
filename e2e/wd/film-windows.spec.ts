// WD-02 Part 4: every step window at 1440 and 390, Dusk and Exhibition, into design/audits/wd/wd-02/ (the names and the window
// list of design/audits/wd/wd-01/), and the A-checks measured on each window at 1440 Dusk and 390 Dusk into checks.json.
//
//   E2E_BASE_URL=http://127.0.0.1:8080 npx playwright test -c e2e/wd/playwright.wd.config.ts film-windows
import { mkdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";

import { judge, measure, type Measured } from "./measure";
import { WD_WINDOWS } from "./windows";

const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:8080";
const OUT = resolve(process.cwd(), "design/audits/wd/wd-02");
const CHECKS = `${OUT}/checks.json`;
const THEMES = ["dusk", "exhibition"] as const;
const results: Measured[] = existsSync(CHECKS) ? JSON.parse(readFileSync(CHECKS, "utf8")).windows : [];

/** Open a window and wait until its dialog, its fonts and its lazy parts are in. */
export async function openWindow(page: Page, path: string, theme: string, width: number): Promise<void> {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
  const sep = path.includes("?") ? "&" : "?";
  const theme_ = theme === "exhibition" ? "noon" : "dusk";
  await page.goto(`${BASE}${path}${sep}theme=${theme_}&viewport=${width === 390 ? "mobile" : "desktop"}`, { waitUntil: "load" });
  await page.locator('[role="dialog"]').first().waitFor({ timeout: 60_000 });
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
  await page.evaluate(() => document.fonts?.ready);
  await page.waitForTimeout(700);
}

mkdirSync(OUT, { recursive: true });

for (const entry of WD_WINDOWS) {
  for (const theme of THEMES) {
    for (const width of [1440, 390] as const) {
      test(`${entry.stem}/${theme}/${width}`, async ({ page }) => {
        await openWindow(page, entry.path, theme, width);
        await expect(page.locator('[role="dialog"]').first(), `${entry.stem} did not open`).toBeVisible();
        const path = `${OUT}/${entry.stem}-${theme}-${width}.jpg`;
        await page.screenshot({ path, type: "jpeg", quality: 85 });
        console.log(`filmed ${entry.stem} ${theme} ${width}`);
        if (theme === "dusk") {
          const m = judge(await measure(page), width, entry.stem);
          const at = results.findIndex((r) => r.window === m.window && r.width === width);
          if (at >= 0) results[at] = m;
          else results.push(m);
          writeFileSync(CHECKS, JSON.stringify({ measured: "1440 and 390 Dusk, in the page (e2e/wd/measure.ts)", windows: results }, null, 1));
        }
      });
    }
  }
}
