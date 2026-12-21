// ST-04, ST-05 Checks: the step viewer opened from the build page and from its Map, at 390, 1024 and 1440, in both themes. The Map
// is where it was when the viewer closes. Frames go to design/audits/st/films/widths/<width>-<theme>/.
import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { N, S } from "../build-page/build";
import { openBuild } from "../picture-viewer/shared";

const STEP_6 = N[9];
const SIZES = [
  { width: 390, height: 844, phone: true },
  { width: 1024, height: 768, phone: false },
  { width: 1440, height: 900, phone: false },
];

for (const theme of ["dusk", "noon"] as const) {
  for (const { phone, ...size } of SIZES) {
    test(`step viewer from the page and the Map at ${size.width}, ${theme}`, async ({ browser }) => {
      test.setTimeout(180_000);
      const page = await openBuild(browser, size, phone, theme);
      const dir = `design/audits/st/films/widths/${size.width}-${theme}`;
      mkdirSync(dir, { recursive: true });
      const frame = (name: string) => page.screenshot({ path: `${dir}/${name}.jpg`, type: "jpeg", quality: 90 });
      const viewer = page.getByTestId("step-viewer");
      const current = viewer.locator("[data-viewer-current]");

      // From the page: Enter on the card, and focus back on it.
      const session = page.locator(`[data-session-key="${S.engine}"]`);
      await session.scrollIntoViewIfNeeded();
      await session.getByTestId("session-facts").click();
      const card = page.locator(`[data-node-id="${STEP_6}"]`).first();
      await card.focus();
      await page.keyboard.press("Enter");
      await expect(current).toHaveAttribute("data-step-id", STEP_6);
      await page.waitForTimeout(500);
      await frame("step");
      if (phone) {
        await viewer.locator("section[data-viewer-index]:not([inert])").getByRole("button", { name: /^Comment/ }).click();
        await expect(page.locator("[data-step-conversation]")).toBeVisible();
        await page.waitForTimeout(500);
        await frame("sheet");
        await page.keyboard.press("Escape");
        await expect(page.locator("[data-step-conversation]")).toHaveCount(0);
      }
      await page.keyboard.press("Escape");
      await expect(viewer).toHaveCount(0);
      await expect(card).toBeFocused();

      // A control of the card's own keeps its job.
      await card.getByRole("button", { name: /options$/ }).first().click();
      await expect(page.getByRole("menu")).toBeVisible();
      await expect(viewer).toHaveCount(0);
      await page.keyboard.press("Escape");

      // From the Map: a double-click on desktop, a tap on the phone.
      const lens = page.getByRole("group", { name: "How to look at the build" });
      if (phone) await lens.getByText("Map", { exact: true }).click();
      else await lens.getByRole("button", { name: "Map" }).click();
      const tile = page.locator(`[data-tile-wrap="${STEP_6}"]`).first();
      // Mid-screen, so the press itself scrolls nothing.
      await tile.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await page.waitForTimeout(800);
      const scroller = page.locator("[data-map-scroll]").first();
      const place = async () => ({ y: await page.evaluate(() => window.scrollY), map: (await scroller.count()) ? await scroller.evaluate((el) => [el.scrollLeft, el.scrollTop]) : null, tile: await tile.boundingBox() });
      const head = tile.locator("[data-compact]").first();
      if (phone) {
        const before = await place();
        await head.tap({ position: { x: 12, y: 12 } });
        await expect(current).toHaveAttribute("data-step-id", STEP_6);
        await page.keyboard.press("Escape");
        await expect(viewer).toHaveCount(0);
        expect(await place()).toEqual(before);
      } else {
        await head.click({ position: { x: 12, y: 12 } });
        await page.waitForTimeout(600);
        await expect(viewer).toHaveCount(0);
        const before = await place();
        await head.dblclick({ position: { x: 12, y: 12 } });
        await expect(current).toHaveAttribute("data-step-id", STEP_6);
        await page.keyboard.press("Escape");
        await expect(viewer).toHaveCount(0);
        await page.waitForTimeout(300);
        expect(await place()).toEqual(before);
      }
      // The Result, for its card in this theme.
      await head[phone ? "tap" : "dblclick"]({ position: { x: 12, y: 12 } });
      await expect(viewer).toBeVisible();
      for (let i = 0; i < 40 && (await current.getAttribute("data-viewer-item")) !== "result"; i++) {
        await page.keyboard.press(phone ? "ArrowDown" : "ArrowRight");
        await page.waitForTimeout(60);
      }
      await expect(current).toHaveAttribute("data-viewer-item", "result");
      await page.waitForTimeout(500);
      await frame("result");
      await page.context().close();
    });
  }
}
