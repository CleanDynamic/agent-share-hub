// WD-05 Part 5: the lower half of Step 1's prompt window (the body scrolled to its end), reader and builder, Dusk and Exhibition, 1440.
import { test } from "@playwright/test";

import { openWindow } from "./open";

const OUT = "design/audits/wd/wd-05";

for (const theme of ["dusk", "exhibition"]) {
  for (const [name, key] of [["reader", "prompt-reader"], ["builder", "prompt-builder"]]) {
    test(`${name} lower ${theme}`, async ({ page }) => {
      await openWindow(page, `/dev/kit/pages/sandbox?build=wd&window=${key}`, theme, 1440);
      await page.locator('[data-testid="modal-body"]').evaluate((body) => { body.scrollTop = body.scrollHeight; });
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/step1-${name}-lower-${theme}-1440.png` });
    });
  }
}
