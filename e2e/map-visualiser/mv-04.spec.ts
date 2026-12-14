// MV-04: films the launch build's Map (/dev/map-visualiser?build=launch&shot=map) with its bar, whole, and with Start on its third
// row, in Noon and Dusk, into design/audits/map-visualiser/mv-04/, and checks the same-time lines are drawn. Needs the dev server.
import { expect, test } from "@playwright/test";

import { servePictures } from "../fixtures/map-visualiser/storage";

const OUT = "design/audits/map-visualiser/mv-04";

for (const theme of ["noon", "dusk"] as const) {
  test(`the launch Map's same-time lines and bar in ${theme}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await servePictures(page);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
    await page.goto(`/dev/map-visualiser?build=launch&theme=${theme}&shot=map`, { waitUntil: "load" });
    const map = page.locator("[data-moment-map]");
    await map.waitFor({ timeout: 60_000 });
    await map.evaluate((el) => {
      (el as HTMLElement).style.maxHeight = "none";
    });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(400);
    await expect(page.locator("[data-same-time-lines] [data-same-time]").first()).toBeVisible();
    const whole = page.locator("[data-moment-map-wrap]");
    await whole.screenshot({ path: `${OUT}/launch-${theme}.png` });
    await page.getByTestId("moment-start").click();
    await page.getByTestId("moment-next").click();
    await page.getByTestId("moment-next").click();
    await expect(page.getByTestId("moment-row")).toHaveText(/^Step 3 of \d+$/);
    await page.waitForTimeout(400);
    await page.evaluate(() => window.scrollTo(0, 0));
    await whole.screenshot({ path: `${OUT}/launch-start-3-${theme}.png` });
    await page.keyboard.press("Escape");
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
