// MV-06: the build page draws the Map by moments. For each example build, open its build page, switch to Map, pick a tile, at
// 1440 (a click fills Details beside the Map) and 390 (the desktop Map shrunk; a tap reads the step). Films each into
// design/audits/map-visualiser/mv-06/. Needs the dev server.
import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { MAP_VISUALISER_BUILDS, MAP_VISUALISER_NAMES, seedFor } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

const OUT = "design/audits/map-visualiser/mv-06";
const SIZES = [
  { name: "1440", width: 1440, height: 900, phone: false },
  { name: "390", width: 390, height: 844, phone: true },
] as const;

for (const name of MAP_VISUALISER_NAMES) {
  for (const size of SIZES) {
    test(`${name}'s build page draws the Map at ${size.name}, and a tile picks`, async ({ browser }) => {
      test.setTimeout(180_000);
      mkdirSync(OUT, { recursive: true });
      const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.phone, hasTouch: size.phone, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
      await installFakeDb(page, seedFor(name));
      await servePictures(page);
      await signIn(page);
      await page.goto(`/b2/${MAP_VISUALISER_BUILDS[name].build.slug}`, { waitUntil: "load" });
      await page.waitForSelector('[data-testid="build-title-block"], [data-testid="build-phone-head"]', { timeout: 60_000 });

      // The page opens on the List.
      await expect(page.locator("[data-moment-map]")).toHaveCount(0);
      const lens = page.getByRole("group", { name: "How to look at the build" });
      if (size.phone) await lens.getByText("Map", { exact: true }).click();
      else await lens.getByRole("button", { name: "Map" }).click();
      const map = page.locator("[data-moment-map]");
      await map.waitFor({ timeout: 30_000 });
      await expect(page.getByTestId("reader-map")).toHaveCount(0);
      await page.waitForTimeout(600);

      // The first prompt on the Map, by its place (a system prompt is a tile here, and the List draws it in its session's head).
      const first = await map.locator("[data-tile-wrap]").filter({ has: page.locator('[data-kind="prompt"]') }).first().getAttribute("data-tile-wrap");
      expect(first).toBeTruthy();
      const card = map.locator(`[data-tile-wrap="${first}"]`).locator(`[data-node-id="${first}"]`).first();
      await card.scrollIntoViewIfNeeded();

      if (size.phone) {
        // The desktop Map, shrunk; a tap reads the step.
        await expect(map).toHaveAttribute("data-fit", "page");
        await page.screenshot({ path: `${OUT}/${name}-390-map.png` });
        await card.click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${OUT}/${name}-390-tap-reads.png` });
      } else {
        // Details stands beside the Map; a click fills it and opens nothing.
        const side = page.getByTestId("build-side-column");
        await expect(side).toHaveAttribute("aria-label", "Details");
        await card.click();
        await expect(page.getByRole("dialog")).toHaveCount(0);
        await expect(side.getByTestId("reader-details")).toHaveAttribute("data-step", first as string);
        await expect(card).toHaveAttribute("data-selected", "true");
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${OUT}/${name}-1440-pick.png` });
        // Back on the List, the step stays selected.
        await lens.getByRole("button", { name: "List" }).click();
        await expect(page.locator(`[data-testid="build-list"] [data-node-id="${first}"]`).first()).toHaveAttribute("data-selected", "true");
      }

      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
