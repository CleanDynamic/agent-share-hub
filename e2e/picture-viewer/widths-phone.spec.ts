// PV-07 Checks: the phone viewer at 390, in both themes, on a picture and on the Map. Frames go to design/audits/pv/films/widths/.
import { expect, test } from "@playwright/test";

import { ITEM_COUNT, VIEWER, frames, openBuild } from "./shared";

for (const theme of ["dusk", "noon"] as const) {
  test(`phone viewer at 390, ${theme}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const page = await openBuild(browser, { width: 390, height: 844 }, true, theme);
    const frame = frames(page, `widths/390-${theme}`);
    const first = page.locator(VIEWER.open).first();
    await first.scrollIntoViewIfNeeded();
    await first.click();
    const viewer = page.locator(VIEWER.root);
    await expect(viewer).toBeVisible();
    await page.waitForTimeout(500);
    await frame("picture");
    // Up to the Map by vertical swipes, as the walk does.
    for (let i = 1; i < ITEM_COUNT; i++) {
      await page.mouse.move(195, 640);
      await page.mouse.down();
      for (let step = 1; step <= 8; step++) await page.mouse.move(195, 640 - (360 * step) / 8);
      await page.mouse.up();
      await expect(viewer.locator(VIEWER.current)).toHaveAttribute("data-viewer-current", String(i));
      await page.waitForTimeout(450);
    }
    await expect(viewer.locator(VIEWER.current)).toHaveAttribute("data-viewer-item", "map");
    await frame("map");
  });
}
