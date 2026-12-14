// MV-05: a phone shows the desktop Map, shrunk to the screen's width (README decision 5). For each example build, the Map at 390
// wide is laid out at 1120 and zoomed to fit, and every box and tile sits where it does on a desktop whose Map is 1120 wide, scaled.
// Films the newsletter build at 390 and 1440 into design/audits/map-visualiser/mv-05/. Needs the dev server.
import { expect, test, type Page } from "@playwright/test";

import { MAP_VISUALISER_NAMES } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

const OUT = "design/audits/map-visualiser/mv-05";
const DESK = 1120;

interface Laid {
  width: number;
  zoom: number;
  places: Record<string, { left: number; top: number; width: number; height: number }>;
  lines: number;
}

/** Every box and tile, in the Map's own coordinates: its place on screen from the Map's corner, divided by the Map's zoom. */
async function laidOut(page: Page): Promise<Laid> {
  return page.locator("[data-map-inner]").evaluate((inner) => {
    const zoom = Number((inner as HTMLElement).dataset.zoom ?? 1);
    const origin = inner.getBoundingClientRect();
    const places: Laid["places"] = {};
    for (const el of inner.querySelectorAll<HTMLElement>("[data-map-box], [data-tile-wrap]")) {
      const r = el.getBoundingClientRect();
      const key = el.dataset.mapBox ? `box ${el.dataset.mapBox}` : `tile ${el.dataset.tileWrap}`;
      places[key] = { left: (r.left - origin.left) / zoom, top: (r.top - origin.top) / zoom, width: r.width / zoom, height: r.height / zoom };
    }
    return { width: (inner as HTMLElement).offsetWidth, zoom, places, lines: inner.querySelectorAll("[data-same-time-lines] [data-same-time]").length };
  });
}

async function open(page: Page, name: string, theme: string) {
  await servePictures(page);
  await page.goto(`/dev/map-visualiser?build=${name}&theme=${theme}&shot=map`, { waitUntil: "load" });
  await page.locator("[data-moment-map]").waitFor({ timeout: 60_000 });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(400);
}

for (const name of MAP_VISUALISER_NAMES) {
  test(`a phone shows ${name}'s desktop Map, shrunk`, async ({ browser }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];

    // The desktop, sized so its Map is exactly 1120 wide, as the phone's is laid out.
    const desk = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const deskPage = await desk.newPage();
    deskPage.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
    await open(deskPage, name, "noon");
    const at1440 = await laidOut(deskPage);
    await deskPage.setViewportSize({ width: 1440 - (at1440.width - DESK), height: 900 });
    await deskPage.waitForTimeout(400);
    const wide = await laidOut(deskPage);
    expect(wide.width).toBe(DESK);
    expect(wide.zoom).toBe(1);

    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    const phonePage = await phone.newPage();
    phonePage.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
    await open(phonePage, name, "noon");
    const small = await laidOut(phonePage);
    expect(small.width).toBe(DESK);
    expect(small.zoom).toBeGreaterThan(0.3);
    expect(small.zoom).toBeLessThan(0.34);
    expect(small.lines).toBe(wide.lines);
    // Nothing runs off the side of the phone's page.
    expect(await phonePage.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    // The same boxes and tiles, in the same places. Across, exactly. Down, the same order and rows: at a zoom near 0.3 a 1px
    // hairline can't draw thinner than one screen pixel, so each tile is a few of the Map's pixels taller and the drift adds up.
    const keys = Object.keys(wide.places);
    expect(Object.keys(small.places).sort()).toEqual([...keys].sort());
    for (const key of keys) {
      const at = wide.places[key];
      const there = small.places[key];
      expect(Math.abs(there.left - at.left), `${key} left`).toBeLessThanOrEqual(2);
      expect(Math.abs(there.width - at.width), `${key} width`).toBeLessThanOrEqual(2);
      expect(Math.abs(there.height - at.height), `${key} height`).toBeLessThanOrEqual(at.height * 0.05 + 8);
      expect(Math.abs(there.top - at.top), `${key} top`).toBeLessThanOrEqual(at.top * 0.04 + 12);
    }
    const byTop = (laid: Laid) => [...keys].sort((a, b) => laid.places[a].top - laid.places[b].top || laid.places[a].left - laid.places[b].left);
    expect(byTop(small)).toEqual(byTop(wide));
    for (const a of keys)
      for (const b of keys)
        if (a.startsWith("tile") && b.startsWith("tile") && Math.abs(wide.places[a].top - wide.places[b].top) < 1)
          expect(Math.abs(small.places[a].top - small.places[b].top), `${a} level with ${b}`).toBeLessThan(1.5);

    expect(errors).toEqual([]);
    await desk.close();
    await phone.close();
  });
}

for (const theme of ["noon", "dusk"] as const) {
  test(`films the newsletter Map at 390 and 1440 in ${theme}`, async ({ browser }) => {
    test.setTimeout(120_000);
    for (const [width, height, phone] of [
      [390, 844, true],
      [1440, 900, false],
    ] as const) {
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      await open(page, "newsletter", theme);
      if (!phone)
        await page.locator("[data-moment-map]").evaluate((el) => {
          (el as HTMLElement).style.maxHeight = "none";
        });
      await page.waitForTimeout(300);
      await page.locator("[data-moment-map-wrap]").screenshot({ path: `${OUT}/newsletter-${width}-${theme}.png` });
      await ctx.close();
    }
  });
}
