// PV-00 Part 2: the phone walk of design/reference/picture-viewer/openbuilds-picture-viewer-phone.mp4, on the real viewer.
// 390 × 844, dark: the page, press the first picture, open and close its caption, swipe up through the build's pictures to
// the Map, pinch the Map and press a tile (its step window opens above the viewer), try past the end, swipe down to close. Its frames go to design/audits/pv/films/phone/, beside
// design/reference/picture-viewer/pictures/phone-1-page.jpg to phone-7-end.jpg.
import { expect, test, type Page } from "@playwright/test";

import { ITEM_COUNT, VIEWER, finishFilm, frames, openBuild } from "./shared";

/** PV-02 turned this on: the phone layout is drawn. */
const PHONE_VIEWER_READY = true;
test.skip(!PHONE_VIEWER_READY, "Waits for PV-02: the phone viewer is not drawn yet.");

/** One vertical swipe with a finger, `dy` up (negative) or down (positive), from the screen's middle. */
async function swipe(page: Page, dy: number) {
  const x = 195;
  const y = dy < 0 ? 640 : 300;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(x, y + (dy * i) / 8);
  await page.mouse.up();
  await page.waitForTimeout(450);
}

test("picture viewer, phone walk", async ({ browser }) => {
  test.setTimeout(240_000);
  const page = await openBuild(browser, { width: 390, height: 844 }, true);
  const frame = frames(page, "phone");
  await frame("page");

  // Press the first picture: it opens on that picture.
  const first = page.locator(VIEWER.open).first();
  await first.scrollIntoViewIfNeeded();
  await frame("at-picture");
  await first.click();
  const viewer = page.locator(VIEWER.root);
  await expect(viewer).toBeVisible();
  await page.waitForTimeout(400);
  await frame("open");

  // The caption opens upwards, then closes to three lines.
  const caption = viewer.locator(VIEWER.caption).first();
  await caption.click();
  await expect(caption).toHaveAttribute("aria-expanded", "true");
  await page.waitForTimeout(300);
  await frame("caption-open");
  await caption.click();
  await expect(caption).toHaveAttribute("aria-expanded", "false");

  // Up through the build's pictures, then its Map.
  for (let i = 1; i < ITEM_COUNT; i++) {
    await swipe(page, -360);
    await expect(viewer.locator(VIEWER.current)).toHaveAttribute("data-viewer-current", String(i));
    await frame(i === ITEM_COUNT - 1 ? "map" : `picture-${i + 1}`);
  }
  await expect(viewer.locator(VIEWER.current)).toHaveAttribute("data-viewer-item", "map");

  // Nothing follows the Map: it gives a little and settles.
  await swipe(page, -300);
  await expect(viewer.locator(VIEWER.current)).toHaveAttribute("data-viewer-current", String(ITEM_COUNT - 1));
  await frame("end");

  // PV-03: pinch the Map, then press a tile: its step's window opens above the viewer, and closing it returns to the viewer.
  const map = viewer.locator("[data-viewer-map]");
  await expect(map).toHaveAttribute("data-zoom", "1");
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", points: { x: number; y: number; id: number }[]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : points.map((point) => ({ x: point.x, y: point.y, id: point.id })) });
  const spread = async (from: number, to: number) => {
    const at = (gap: number) => [{ x: 195 - gap / 2, y: 330, id: 1 }, { x: 195 + gap / 2, y: 330, id: 2 }];
    await touch("touchStart", at(from));
    for (let i = 1; i <= 8; i++) await touch("touchMove", at(from + ((to - from) * i) / 8));
    await touch("touchEnd", []);
    await page.waitForTimeout(250);
  };
  await spread(80, 240);
  expect(Number(await map.getAttribute("data-zoom"))).toBeGreaterThan(1.5);
  await frame("map-zoomed");
  await spread(240, 60);
  await expect(map).toHaveAttribute("data-zoom", "1");
  await viewer.locator("[data-tile-id]").first().click();
  const window = page.locator('[data-testid="full-prompt-window"], [data-testid="part-window"]').first();
  await expect(window).toBeVisible();
  await page.waitForTimeout(400);
  await frame("map-step-window");
  await page.keyboard.press("Escape");
  await expect(window).toHaveCount(0);
  await expect(viewer).toBeVisible();

  // Swipe down to close; focus goes back to the picture pressed.
  await swipe(page, 280);
  await expect(viewer).toHaveCount(0);
  await frame("closed");
  await finishFilm(page, "phone");
});
