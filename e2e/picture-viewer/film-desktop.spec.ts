// PV-00 Part 2: the desktop walk of design/reference/picture-viewer/openbuilds-picture-viewer-desktop.mp4, on the real
// viewer. 1440 × 900, dark: the page, press the first picture, next through the build's pictures to the live Map, scroll it,
// Expand all, select a tile, double-click it to open its window, the comments in the panel, Close. Its frames go to
// design/audits/pv/films/desktop/, beside design/reference/picture-viewer/pictures/desktop-1-page.jpg to desktop-8-comments.jpg.
import { expect, test } from "@playwright/test";

import { ITEM_COUNT, VIEWER, finishFilm, frames, openBuild } from "./shared";


test("picture viewer, desktop walk", async ({ browser }) => {
  test.setTimeout(240_000);
  const page = await openBuild(browser, { width: 1440, height: 900 }, false);
  const frame = frames(page, "desktop");
  await frame("page");

  // Press the first picture: it opens on that picture, with "1 / 5" and no previous arrow.
  const first = page.locator(VIEWER.open).first();
  await first.scrollIntoViewIfNeeded();
  await first.click();
  const viewer = page.locator(VIEWER.root);
  await expect(viewer).toBeVisible();
  await expect(viewer.locator(VIEWER.previous)).toHaveCount(0);
  await expect(viewer.getByText(`1 / ${ITEM_COUNT}`)).toBeVisible();
  await page.waitForTimeout(400);
  await frame("open");

  // Next through the build's pictures, then its Map; the next arrow is gone at the end.
  for (let i = 1; i < ITEM_COUNT; i++) {
    await viewer.locator(VIEWER.next).click();
    await page.waitForTimeout(400);
    await expect(viewer.locator(VIEWER.current)).toHaveAttribute("data-viewer-current", String(i));
    if (i === 3) await frame("picture-4");
  }
  await expect(viewer.locator(VIEWER.current)).toHaveAttribute("data-viewer-item", "map");
  await expect(viewer.locator(VIEWER.next)).toHaveCount(0);
  await frame("map");

  // The live Map: scroll it, Expand all, select a tile, double-click it for its window, which opens above the viewer.
  const map = viewer.locator(VIEWER.current);
  // The Map card scrolls inside, by the wheel.
  const card = viewer.locator("[data-viewer-map]");
  const box = await card.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    for (let i = 0; i < 8; i++) await page.mouse.wheel(0, 80);
    await page.waitForTimeout(300);
    // The card, or the Map's own frame inside it, has scrolled.
    expect(await card.evaluate((el) => Math.max(el.scrollTop, ...[...el.querySelectorAll("*")].map((inner) => inner.scrollTop)))).toBeGreaterThan(0);
    await frame("map-scrolled");
  }
  await map.getByRole("button", { name: "Expand all" }).click();
  await page.waitForTimeout(500);
  await expect(map.getByRole("button", { name: "Collapse all" })).toBeVisible();
  await frame("expand-all");
  // A click picks the tile, which the Map rings; the viewer is still on the Map.
  const tile = map.getByText("Desk voice", { exact: true }).first();
  await tile.click();
  await page.waitForTimeout(300);
  await expect(viewer.locator(VIEWER.current)).toHaveAttribute("data-viewer-item", "map");
  // A double click opens its window above the viewer.
  await tile.dblclick();
  const stepWindow = page.getByRole("dialog", { name: /Desk voice/ });
  await expect(stepWindow).toBeVisible();
  await page.waitForTimeout(500);
  await frame("step-window");
  // Escape closes the window first, then the viewer.
  await page.keyboard.press("Escape");
  await expect(stepWindow).toHaveCount(0);
  await expect(viewer).toBeVisible();
  await page.waitForTimeout(400);

  // The comments, under the action bar in the panel.
  const panel = viewer.locator("[data-viewer-panel]");
  const said = panel.getByText("We run a similar desk in Edinburgh", { exact: false }).first();
  await said.scrollIntoViewIfNeeded();
  await expect(said).toBeVisible();
  // PV-04: the comments' heading lines up with the caption.
  const heading = await panel.locator("#viewer-comments-heading").boundingBox();
  const caption = await panel.locator("[data-viewer-caption]").first().boundingBox();
  expect(heading && caption ? Math.round(heading.x - caption.x) : null).toBe(0);
  await frame("comments");

  // Escape the second time closes the viewer: the page is where it was, and focus is back on the picture pressed.
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);
  await expect(first).toBeFocused();
  await frame("closed");
  await finishFilm(page, "desktop");
});
