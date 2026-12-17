// WD-13 Part 4: code inside a step (sent with, made by, written by hand), into design/audits/wd/wd-13/, at 1440 and 390, both themes.
//   E2E_BASE_URL=http://127.0.0.1:8080 npx playwright test -c e2e/wd/playwright.wd.config.ts film-code-inside
import { test } from "@playwright/test";

import { openWindow } from "./open";

const OUT = "design/audits/wd/wd-13";
const STATES = { "step-3-2-sent": "code-sent", "step-3-3-made": "code-made", "step-6-manual": "code-manual-step", "step-6-1-code": "code-manual" } as const;

for (const theme of ["dusk", "exhibition"]) {
  for (const width of [1440, 390]) {
    for (const [name, state] of Object.entries(STATES)) {
      test(`${name} ${theme}-${width}`, async ({ page }) => {
        await openWindow(page, `/dev/kit/pages/sandbox?build=wd&window=${state}`, theme, width);
        await page.screenshot({ path: `${OUT}/${name}-${theme}-${width}.png` });
        if (state === "code-made") {
          await page.getByTestId("modal-body").evaluate((el) => el.scrollTo(0, el.scrollHeight));
          await page.waitForTimeout(200);
          await page.screenshot({ path: `${OUT}/${name}-lower-${theme}-${width}.png` });
        }
      });
    }
  }
}
