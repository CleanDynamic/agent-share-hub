// MV-07: the Map editor in the composer's Map tab, on the inheritance tax build (a draft of it, so the composer edits it). Selects
// a box and changes its alignment, picture (added, off and on, its side and size), fill and title; selects a step and moves it
// later and earlier, and a refused Earlier; the background's presets and a hex; zoom. Films pictures 07 to 10 into
// design/audits/map-visualiser/mv-07/. Needs the dev server.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

import { openComposerMap } from "./composer";

const OUT = "design/audits/map-visualiser/mv-07";
const PICTURE = resolve(process.cwd(), "e2e/fixtures/map-visualiser/pictures/bill.jpg");

const bar = (page: Page) => page.getByTestId("moment-floating-bar");

/** The first tile whose Earlier is refused with a floor's reason. */
async function refusedTile(page: Page, map: Locator) {
  const ids = await map.locator("[data-tile-wrap]").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.tileWrap as string));
  for (const id of ids) {
    await map.locator(`[data-tile-wrap="${id}"] [data-node-id="${id}"]`).first().click();
    if (await page.locator("[data-move-refusal]").count()) return id;
  }
  throw new Error("no refused tile");
}

test("the composer's Map tab edits the inheritance tax build's Map", async ({ browser }) => {
  test.setTimeout(240_000);
  mkdirSync(OUT, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  const { map } = await openComposerMap(page, "iht");
  await expect(page.getByTestId("moment-zoom")).toHaveText("90%");
  await page.screenshot({ path: `${OUT}/00-editor.png` });

  // A box: its head selects it, its bar floats above it.
  const head = map.locator("[data-box-head]").nth(1);
  const key = (await head.getAttribute("data-box-head")) as string;
  await head.click({ position: { x: 200, y: 20 } });
  await expect(bar(page).getByTestId("moment-floating-name")).toHaveText(/^Session \d+$/);
  await bar(page).getByRole("button", { name: "Steps in the centre" }).click();
  await expect(bar(page).getByRole("button", { name: "Steps in the centre" })).toHaveAttribute("aria-pressed", "true");
  // Picture: added, then off and on again, on the left, small.
  await page.locator("[data-picture-input]").setInputFiles(PICTURE);
  await expect(bar(page).getByRole("button", { name: "Replace picture" })).toBeVisible({ timeout: 15_000 });
  await bar(page).getByRole("button", { name: "None", exact: true }).click();
  await expect(map.locator(`[data-box-session="${key}"] [data-box-picture], [data-box-aside="${key}"] [data-box-picture]`)).toHaveCount(0);
  await bar(page).getByRole("button", { name: "Left", exact: true }).click();
  await bar(page).getByRole("button", { name: "S", exact: true }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/07-editor-box.png` });
  // More: fill and title.
  await bar(page).getByTestId("moment-more").click();
  await expect(page.getByTestId("moment-more-menu")).toBeVisible();
  await page.screenshot({ path: `${OUT}/09-editor-more.png` });
  await page.getByRole("menuitemcheckbox", { name: "Green fill" }).click();
  await expect(page.getByRole("menuitemcheckbox", { name: "Green fill" })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("moment-more-menu")).toHaveCount(0);
  await expect(bar(page)).toHaveCount(1);
  await bar(page).getByTestId("moment-more").click();
  await page.getByRole("menuitem", { name: "Edit title" }).click();
  const title = map.locator('[data-edit-field="title"]');
  await expect(title).toBeFocused();
  await title.fill("Rules, checked twice");
  await title.press("Enter");
  await expect(map.locator(`[data-map-box="${key}"]`)).toBeFocused();
  await expect(map.locator(`[data-box-head="${key}"]`)).toContainText("Rules, checked twice");

  // A step: a refused Earlier, then Later and Earlier on a step that can move.
  await refusedTile(page, map);
  await expect(page.getByTestId("moment-earlier")).toBeDisabled();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/08-editor-step-refused.png` });
  const ids = await map.locator("[data-tile-wrap]").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.tileWrap as string));
  let moved = false;
  for (const id of ids) {
    await map.locator(`[data-tile-wrap="${id}"] [data-node-id="${id}"]`).first().click();
    if (await page.getByTestId("moment-later").isDisabled()) continue;
    const was = await map.locator(`[data-tile-wrap="${id}"]`).getAttribute("data-moment");
    await page.getByTestId("moment-later").click();
    await expect(page.getByTestId("moment-earlier")).toBeEnabled();
    await page.getByTestId("moment-earlier").click();
    await expect(map.locator(`[data-tile-wrap="${id}"]`)).toHaveAttribute("data-moment", was as string);
    moved = true;
    break;
  }
  expect(moved).toBe(true);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(bar(page)).toHaveCount(0);

  // The background: a preset, then a hex.
  await page.getByTestId("moment-background").click();
  await expect(page.getByTestId("moment-background-menu")).toBeVisible();
  await page.screenshot({ path: `${OUT}/10-editor-background.png` });
  await page.getByTestId("moment-background-menu").getByRole("radio", { name: "Slate" }).click();
  await page.getByTestId("moment-background-hex").fill("#2B3A4A");
  await page.getByTestId("moment-background-use").click();
  await page.keyboard.press("Escape");

  // Zoom.
  await page.getByTestId("moment-zoom-in").click();
  await expect(page.getByTestId("moment-zoom")).toHaveText("100%");
  await page.getByTestId("moment-zoom-out").click();
  await page.getByTestId("moment-zoom-out").click();
  await expect(page.getByTestId("moment-zoom")).toHaveText("80%");
  await page.screenshot({ path: `${OUT}/11-editor-after.png` });

  expect(errors).toEqual([]);
  await ctx.close();
});
