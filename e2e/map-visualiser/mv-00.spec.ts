// MV-00: films /dev/map-visualiser for each example build in Noon and Dusk at 1440, into design/audits/map-visualiser/mv-00/.
// The page draws the build page's Map as main has it before the series (`ReaderMap`), so these are the "before" pictures.
// Needs the dev server (`npm run dev`); the page is DEV ONLY.
import { expect, test } from "@playwright/test";

import { MAP_VISUALISER_NAMES } from "../fixtures/map-visualiser";

const OUT = "design/audits/map-visualiser/mv-00";

for (const theme of ["noon", "dusk"] as const) {
  for (const name of MAP_VISUALISER_NAMES) {
    test(`the dev page draws ${name} in ${theme}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
      await page.goto(`/dev/map-visualiser?build=${name}&theme=${theme}`, { waitUntil: "load" });
      await page.getByTestId("reader-map").waitFor({ timeout: 60_000 });
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      // The canvas draws only the boxes near the view (MS-13): the window is made as tall as the page, so every box is in it.
      for (let pass = 0; pass < 3; pass += 1) {
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        await page.setViewportSize({ width: 1440, height });
        await page.waitForTimeout(400);
      }
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/${name}-${theme}.png`, fullPage: true });
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
