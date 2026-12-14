// MV-02: films the Map (`MomentMap`, /dev/map-visualiser?shot=map) for each example build in Noon and Dusk, whole, into
// design/audits/map-visualiser/mv-02/, and checks that nothing scrolls sideways at 1280. Needs the dev server (`npm run dev`).
import { expect, test } from "@playwright/test";

import { MAP_VISUALISER_NAMES } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

const OUT = "design/audits/map-visualiser/mv-02";

for (const theme of ["noon", "dusk"] as const) {
  for (const name of MAP_VISUALISER_NAMES) {
    test(`the Map draws ${name} in ${theme}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      await servePictures(page);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
      await page.goto(`/dev/map-visualiser?build=${name}&theme=${theme}&shot=map`, { waitUntil: "load" });
      const map = page.locator("[data-moment-map]");
      await map.waitFor({ timeout: 60_000 });
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      // Whole: the frame's own height cap is lifted for the picture, so every box is in it.
      await map.evaluate((el) => {
        (el as HTMLElement).style.maxHeight = "none";
      });
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(400);
      await map.screenshot({ path: `${OUT}/${name}-${theme}.png` });
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}

for (const name of MAP_VISUALISER_NAMES) {
  test(`nothing scrolls sideways at 1280: ${name}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`/dev/map-visualiser?build=${name}&shot=map`, { waitUntil: "load" });
    const map = page.locator("[data-moment-map]");
    await map.waitFor({ timeout: 60_000 });
    const sizes = await map.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth, page: document.documentElement.scrollWidth, window: window.innerWidth }));
    expect(sizes.scroll).toBeLessThanOrEqual(sizes.client);
    expect(sizes.page).toBeLessThanOrEqual(sizes.window);
    await ctx.close();
  });
}
