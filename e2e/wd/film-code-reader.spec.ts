// WD-14 Part 4: code for readers and its tiles, into design/audits/wd/wd-14/, at 1440, 1180, 900 and 390, in both themes.
// The reader windows (a code prompt, code sent with a prompt, made code, code written by hand, code not shared), and the List and the
// Map with Steps 3, 4 and 6 on them.
//   E2E_BASE_URL=http://127.0.0.1:8080 npx playwright test -c e2e/wd/playwright.wd.config.ts film-code-reader
import { test } from "@playwright/test";

import { openWindow } from "./open";

const OUT = "design/audits/wd/wd-14";
const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:8080";
const WINDOWS = { "step-4-prompt": "code-reader-prompt", "step-3-2-sent": "code-reader-sent", "step-3-3-made": "code-reader-made", "step-6-1-manual": "code-reader-manual", "step-4-private": "code-reader-private" } as const;

for (const theme of ["dusk", "exhibition"]) {
  for (const width of [1440, 1180, 900, 390]) {
    for (const [name, state] of Object.entries(WINDOWS)) {
      test(`window ${name} ${theme}-${width}`, async ({ page }) => {
        await openWindow(page, `/dev/kit/pages/sandbox?build=wd&window=${state}`, theme, width);
        await page.screenshot({ path: `${OUT}/window-${name}-${theme}-${width}.png` });
        if (state === "code-reader-made" && (width === 1440 || width === 390)) {
          await page.getByTestId("part-body").evaluate((el) => el.scrollTo(0, el.scrollHeight));
          await page.waitForTimeout(200);
          await page.screenshot({ path: `${OUT}/window-${name}-lower-${theme}-${width}.png` });
        }
      });
    }
    for (const [name, state] of [["list", "code-list"], ["map", "code-map"]]) {
      test(`${name} ${theme}-${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
        await page.goto(`${BASE}/dev/kit/pages/sandbox?build=wd&window=${state}&theme=${theme === "exhibition" ? "noon" : "dusk"}&viewport=${width === 390 ? "mobile" : "desktop"}`, { waitUntil: "load" });
        await page.getByTestId("wd-window").waitFor({ timeout: 60_000 });
        await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
        await page.evaluate(() => document.fonts?.ready);
        await page.waitForTimeout(900);
        await page.screenshot({ path: `${OUT}/${name}-${theme}-${width}.png`, fullPage: true });
      });
    }
  }
}
