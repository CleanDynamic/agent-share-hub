// WD-03 Part 3: the WD fixture's prompt window holding LONG (the 149-word prompt) and a short one, in both themes, filmed into design/audits/wd/wd-03/.
//   E2E_BASE_URL=http://127.0.0.1:5173 npx playwright test -c e2e/wd/playwright.wd.config.ts film-boxes-grow
import { test } from "@playwright/test";

import { openWindow } from "./open";

const OUT = "design/audits/wd/wd-03";
const LONG = "/dev/kit/pages/sandbox?build=wd&window=prompt-builder-long";
const SHORT = "/dev/kit/pages/sandbox?build=wd&window=prompt-builder";
const LONG_SIZES: Array<[number, number]> = [[1440, 900], [1440, 700], [390, 844]];

for (const theme of ["dusk", "exhibition"]) {
  for (const [width, height] of LONG_SIZES) {
    test(`prompt long ${theme} ${width}x${height}`, async ({ page }) => {
      await openWindow(page, LONG, theme, width);
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/prompt-long-${theme}-${width}x${height}.jpg`, type: "jpeg", quality: 88 });
    });
  }
  test(`prompt short ${theme} 1440x900`, async ({ page }) => {
    await openWindow(page, SHORT, theme, 1440);
    await page.screenshot({ path: `${OUT}/prompt-short-${theme}-1440x900.jpg`, type: "jpeg", quality: 88 });
  });
}
