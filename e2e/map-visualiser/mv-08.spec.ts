// MV-08: the Map editor's edits are saved to the draft. On the newsletter build's composer: change a box's fill and the
// background, reload and see both; Undo, and see the background go back. Films into design/audits/map-visualiser/mv-08/.
// Needs the dev server.
import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { openComposerMap } from "./composer";

const OUT = "design/audits/map-visualiser/mv-08";

test("an edit on the composer's Map is kept across a reload, and Undo takes it back", async ({ browser }) => {
  test.setTimeout(240_000);
  mkdirSync(OUT, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  const { db, map } = await openComposerMap(page, "newsletter");
  const id = MAP_VISUALISER_BUILDS.newsletter.build.id;
  const stored = () => (db.tables.get("builds")?.find((row) => row.id === id) as { making: Record<string, unknown> }).making;
  const key = (MAP_VISUALISER_BUILDS.newsletter.build.making.session_order as string[])[2];

  // Session 3's fill, from none to violet.
  await map.locator(`[data-box-head="${key}"]`).click({ position: { x: 200, y: 20 } });
  await page.getByTestId("moment-floating-bar").getByTestId("moment-more").click();
  await page.getByRole("menuitemcheckbox", { name: "Violet fill" }).click();
  await expect.poll(() => (stored().map_boxes as Record<string, { fill?: string }>)[key]?.fill, { timeout: 15_000 }).toBe("violet");
  await page.keyboard.press("Escape");
  // The background, from paper to dusk.
  await page.getByTestId("moment-background").click();
  await page.getByTestId("moment-background-menu").getByRole("radio", { name: "Dusk" }).click();
  await expect.poll(() => stored().map_canvas, { timeout: 15_000 }).toBe("dusk");
  await page.keyboard.press("Escape");
  const before = await map.locator(`[data-map-box="${key}"]`).evaluate((el) => getComputedStyle(el).backgroundColor);
  await page.screenshot({ path: `${OUT}/01-edited.png` });

  // A reload shows the saved Map.
  await page.reload({ waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
  const lens = page.getByRole("button", { name: "Map", exact: true }).first();
  if ((await lens.getAttribute("aria-pressed")) !== "true") await lens.click();
  const again = page.getByRole("region", { name: "Map of the build" });
  await again.waitFor({ timeout: 30_000 });
  await expect(again.locator(`[data-map-box="${key}"]`)).toHaveCSS("background-color", before);
  await page.screenshot({ path: `${OUT}/02-reloaded.png` });

  // Undo is in the build's history for the visit; a reload starts it empty, so make one more edit and take it back.
  await page.getByTestId("moment-background").click();
  await page.getByTestId("moment-background-menu").getByRole("radio", { name: "Slate" }).click();
  await expect.poll(() => stored().map_canvas, { timeout: 15_000 }).toBe("slate");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Undo: Changed the Map's background" }).click();
  await expect.poll(() => stored().map_canvas, { timeout: 15_000 }).toBe("dusk");
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/03-undone.png` });

  expect(errors).toEqual([]);
  await ctx.close();
});
