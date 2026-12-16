// WD-05 Part 5: Step 1's prompt window, as a reader opens it and as its builder does, at 1440, 1180, 900 and 390 in both themes,
// and the builder's long state (the box grows), into design/audits/wd/wd-05/.
//   E2E_BASE_URL=http://127.0.0.1:5173 npx playwright test -c e2e/wd/playwright.wd.config.ts film-prompt
import { test } from "@playwright/test";

import { openWindow } from "./open";

const OUT = "design/audits/wd/wd-05";
const WIDTHS = [1440, 1180, 900, 390];
const STATES: Array<[string, string]> = [["reader", "prompt-reader"], ["builder", "prompt-builder"], ["builder-long", "prompt-builder-long"]];

for (const theme of ["dusk", "exhibition"]) {
  for (const width of WIDTHS) {
    for (const [name, key] of STATES) {
      if (name === "builder-long" && width !== 1440 && width !== 390) continue;
      test(`${name} ${theme} ${width}`, async ({ page }) => {
        await openWindow(page, `/dev/kit/pages/sandbox?build=wd&window=${key}`, theme, width);
        await page.screenshot({ path: `${OUT}/step1-${name}-${theme}-${width}.png` });
      });
    }
  }
}
