// WD-08 Part 3: the dataset window for readers, into design/audits/wd/wd-08/: both fixture datasets and one saved before WD-06,
// at 1440, 1180, 900 and 390, in both themes.
//   E2E_BASE_URL=http://127.0.0.1:8080 npx playwright test -c e2e/wd/playwright.wd.config.ts film-dataset-reader
import { test } from "@playwright/test";

import { openWindow } from "./open";

const OUT = "design/audits/wd/wd-08";

for (const theme of ["dusk", "exhibition"]) {
  for (const width of [1440, 1180, 900, 390]) {
    for (const [name, key] of [["tickets", "dataset-reader"], ["help-articles", "dataset2-reader"], ["old", "dataset-old-reader"]]) {
      test(`reader ${name} ${theme}-${width}`, async ({ page }) => {
        await openWindow(page, `/dev/kit/pages/sandbox?build=wd&window=${key}`, theme, width);
        await page.screenshot({ path: `${OUT}/reader-${name}-${theme}-${width}.png` });
        if (width === 1440 || width === 390) {
          await page.getByTestId("part-body").evaluate((el) => el.scrollTo(0, el.scrollHeight));
          await page.waitForTimeout(200);
          await page.screenshot({ path: `${OUT}/reader-${name}-lower-${theme}-${width}.png` });
        }
      });
    }
  }
}
