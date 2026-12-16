// PV-04 Checks: the desktop viewer at 1440 and 1180, in both themes, on a picture and on the Map. Frames go to
// design/audits/pv/films/widths/.
import { expect, test } from "@playwright/test";

import { ITEM_COUNT, VIEWER, frames, openBuild } from "./shared";

for (const width of [1440, 1180]) {
  for (const theme of ["dusk", "noon"] as const) {
    test(`desktop viewer at ${width}, ${theme}`, async ({ browser }) => {
      test.setTimeout(180_000);
      const page = await openBuild(browser, { width, height: 900 }, false, theme);
      const frame = frames(page, `widths/${width}-${theme}`);
      const first = page.locator(VIEWER.open).first();
      await first.scrollIntoViewIfNeeded();
      await first.click();
      const viewer = page.locator(VIEWER.root);
      await expect(viewer.locator("[data-viewer-panel]")).toBeVisible();
      // After the open has settled: the panel slides in as the viewer opens.
      await page.waitForTimeout(400);
      const panel = await viewer.locator("[data-viewer-panel]").boundingBox();
      expect(panel?.width).toBe(400);
      expect(Math.round((panel?.x ?? 0) + (panel?.width ?? 0))).toBe(width);
      await frame("picture");
      for (let i = 1; i < ITEM_COUNT; i++) await viewer.locator(VIEWER.next).click();
      await expect(viewer.locator(VIEWER.current)).toHaveAttribute("data-viewer-item", "map");
      await page.waitForTimeout(600);
      await frame("map");
    });
  }
}
