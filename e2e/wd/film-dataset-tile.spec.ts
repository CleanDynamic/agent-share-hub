// WD-09 Part 3: the dataset tile on the List at 1440, 1180, 900 and 390, in both themes, into design/audits/wd/wd-09/.
//   E2E_BASE_URL=http://127.0.0.1:8080 npx playwright test -c e2e/wd/playwright.wd.config.ts film-dataset-tile
import { test } from "@playwright/test";

const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:8080";
const OUT = "design/audits/wd/wd-09";

for (const theme of ["dusk", "exhibition"]) {
  for (const width of [1440, 1180, 900, 390]) {
    test(`dataset tile ${theme}-${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await page.goto(`${BASE}/dev/kit/pages/sandbox?build=wd&theme=${theme === "exhibition" ? "noon" : "dusk"}&viewport=${width === 390 ? "mobile" : "desktop"}`, { waitUntil: "load" });
      const tile = page.getByTestId("dataset-tile").first();
      await tile.waitFor({ timeout: 60_000 });
      await page.evaluate(() => document.fonts?.ready);
      await page.waitForTimeout(500);
      await tile.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${OUT}/tile-${theme}-${width}.png` });
    });
  }
}
