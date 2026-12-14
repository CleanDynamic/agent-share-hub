// MV-03: films file tabs on the Map (/dev/map-visualiser?shot=map) and the List (?shot=list) in Noon and Dusk, into
// design/audits/map-visualiser/mv-03/: a tile with one tab on an edge, three side by side, four (a stack of two rows) where a
// build has one, and a tab opened by pointing at it. Needs the dev server (`npm run dev`).
import { expect, test, type Locator, type Page } from "@playwright/test";

import { MAP_VISUALISER_NAMES } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

const OUT = "design/audits/map-visualiser/mv-03";
const WRAP = { map: "[data-tile-wrap]", list: "[data-uses-tabs-wrap]" } as const;

/** The first tile in any of the four builds whose fullest edge holds `count` tabs (`count` and up for the last). */
async function findTile(page: Page, theme: string, shot: "map" | "list", count: number, orMore: boolean): Promise<Locator | null> {
  for (const name of MAP_VISUALISER_NAMES) {
    await page.goto(`/dev/map-visualiser?build=${name}&theme=${theme}&shot=${shot}`, { waitUntil: "load" });
    /* The build page's List opens with its sessions shut: open them all, so every tile and its tabs are drawn. */
    if (shot === "list") await page.getByRole("button", { name: "Expand all" }).click({ timeout: 60_000 });
    await page.locator("[data-edge-tabs]").first().waitFor({ timeout: 30_000 }).catch(() => undefined);
    await page.locator("[data-moment-map]").evaluate((el) => ((el as HTMLElement).style.maxHeight = "none")).catch(() => undefined);
    const at = await page.evaluate(
      ({ selector, count, orMore }) =>
        [...document.querySelectorAll(selector)].findIndex((el) => {
          const most = Math.max(...["top", "bottom"].map((edge) => el.querySelectorAll(`[data-edge-tabs="${edge}"] [data-edge-tab]`).length));
          return most === count || (orMore && most > count);
        }),
      { selector: WRAP[shot], count, orMore },
    );
    if (at >= 0) return page.locator(WRAP[shot]).nth(at);
  }
  return null;
}

/** The tile and the tabs that reach past its edges. */
async function shoot(page: Page, wrap: Locator, path: string) {
  const box = await wrap.boundingBox();
  if (!box) throw new Error("no box");
  const pad = 40;
  await page.screenshot({ path, clip: { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad), width: box.width + 2 * pad, height: box.height + 2 * pad } });
}

for (const theme of ["noon", "dusk"] as const) {
  for (const shot of ["map", "list"] as const) {
    test(`file tabs on the ${shot} in ${theme}`, async ({ browser }) => {
      test.setTimeout(240_000);
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      await servePictures(page);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
      const found: string[] = [];
      for (const [label, count, orMore] of [["one", 1, false], ["three", 3, false], ["four", 4, true]] as const) {
        const wrap = await findTile(page, theme, shot, count, orMore);
        if (!wrap) continue;
        await wrap.scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
        await shoot(page, wrap, `${OUT}/${shot}-${label}-${theme}.png`);
        found.push(label);
        if (label === "one") {
          const tab = wrap.locator("[data-edge-tab]").first();
          await tab.hover();
          await expect(tab).toHaveAttribute("data-open", "true");
          await shoot(page, wrap, `${OUT}/${shot}-open-${theme}.png`);
          await page.mouse.move(0, 0);
          await expect(tab).toHaveAttribute("data-open", "false");
          await tab.focus();
          await expect(tab).toHaveAttribute("data-open", "true");
        }
      }
      console.log(`${shot} ${theme}: ${found.join(", ")}`);
      expect(found).toContain("one");
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
