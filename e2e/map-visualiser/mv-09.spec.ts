// MV-09: the series end to end, against the four example builds. The build page's Map at 1440 and 390; a tab opens to its step
// and a List tab selects the step it names; the composer moves a step later and earlier, is refused a move, changes a box's
// fill and picture and the background, keeps them across a reload, and takes one back with Undo; a posted draft's build page
// draws the same Map. Films into design/audits/map-visualiser/mv-09/. Needs the dev server.
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { MAP_VISUALISER_BUILDS, MAP_VISUALISER_NAMES, seedFor, type MapVisualiserName } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";
import { openComposerMap } from "./composer";

const OUT = "design/audits/map-visualiser/mv-09";
const SIZES = [
  { name: "1440", width: 1440, height: 900, phone: false },
  { name: "390", width: 390, height: 844, phone: true },
] as const;
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

async function openBuildMap(page: Page, phone: boolean) {
  const lens = page.getByRole("group", { name: "How to look at the build" });
  if (phone) await lens.getByText("Map", { exact: true }).click();
  else await lens.getByRole("button", { name: "Map" }).click();
  const map = page.locator("[data-moment-map]");
  await map.waitFor({ timeout: 30_000 });
  await page.waitForTimeout(600);
  return map;
}

async function openBuildPage(page: Page, name: MapVisualiserName) {
  await page.goto(`/b2/${MAP_VISUALISER_BUILDS[name].build.slug}`, { waitUntil: "load" });
  await page.waitForSelector('[data-testid="build-title-block"], [data-testid="build-phone-head"]', { timeout: 60_000 });
}

/** Each placed tile's row on the Map, by step: what "the same Map" means. */
const rowsOf = (map: ReturnType<Page["locator"]>) =>
  map.locator("[data-tile-wrap]").evaluateAll((tiles) =>
    Object.fromEntries(tiles.map((el) => [el.getAttribute("data-tile-wrap"), el.getAttribute("data-moment")])),
  );

for (const name of MAP_VISUALISER_NAMES) {
  for (const size of SIZES) {
    test(`${name}'s build page Map at ${size.name}`, async ({ browser }) => {
      test.setTimeout(180_000);
      mkdirSync(OUT, { recursive: true });
      const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.phone, hasTouch: size.phone, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
      await installFakeDb(page, seedFor(name));
      await servePictures(page);
      await signIn(page);
      await openBuildPage(page, name);
      const map = await openBuildMap(page, size.phone);
      await expect(map.locator("[data-tile-wrap]").first()).toBeVisible();
      await map.screenshot({ path: `${OUT}/${name}-${size.name}-map.png` });
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}

test("a tab on the Map opens to its step; a List tab selects the step it names", async ({ browser }) => {
  test.setTimeout(180_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await installFakeDb(page, seedFor("iht"));
  await servePictures(page);
  await signIn(page);
  await openBuildPage(page, "iht");

  // On the List (its sessions open folded; open them all, so the step a tab names is drawn): a tab that names a step selects it.
  const list = page.getByTestId("build-list");
  const heads = list.locator('[data-testid="session-head"][data-collapsed="true"]');
  while ((await heads.count()) > 0) {
    await heads.first().click();
    await page.waitForTimeout(300);
  }
  const listTab = list.locator("[data-edge-tab]").first();
  await listTab.scrollIntoViewIfNeeded();
  await listTab.hover();
  await expect(listTab).toHaveAttribute("data-open", "true");
  await listTab.click();
  await expect(list.locator('[data-node-id][data-selected="true"]').first()).toBeVisible();
  await page.screenshot({ path: `${OUT}/tab-list-selects.png` });

  // On the Map: hovering a tab opens it to its full name and step.
  const map = await openBuildMap(page, false);
  const tab = map.locator("[data-edge-tab]").first();
  await tab.scrollIntoViewIfNeeded();
  await expect(tab).toHaveAttribute("data-open", "false");
  await tab.hover();
  await expect(tab).toHaveAttribute("data-open", "true");
  await expect(tab).toContainText("Step");
  await page.screenshot({ path: `${OUT}/tab-map-open.png` });
  await ctx.close();
});

test("the composer's edits are kept, taken back with Undo, and posted to the build page", async ({ browser }) => {
  test.setTimeout(300_000);
  mkdirSync(OUT, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  const { db, map } = await openComposerMap(page, "iht");
  const { id, making } = MAP_VISUALISER_BUILDS.iht.build;
  const stored = () => (db.tables.get("builds")?.find((row) => row.id === id) as { making: Record<string, unknown> }).making;
  const key = (making.session_order as string[])[0];
  const bar = page.getByTestId("moment-floating-bar");

  // A refused move: a step that can go neither way says why, and nothing is saved.
  const tiles = map.locator("[data-tile-wrap]");
  let moved: string | null = null;
  let refused = false;
  for (let i = 0; i < (await tiles.count()) && (!moved || !refused); i += 1) {
    const tile = tiles.nth(i);
    await tile.locator("[data-node-id]").first().click();
    await bar.waitFor();
    const later = bar.getByTestId("moment-later");
    if (!refused && (await page.locator("[data-move-refusal]").count()) > 0) {
      refused = true;
      await page.screenshot({ path: `${OUT}/composer-01-refused.png` });
    }
    if (!moved && (await later.isEnabled())) {
      moved = await tile.getAttribute("data-tile-wrap");
      const before = JSON.stringify(stored().map_moments ?? null);
      await later.click();
      await expect.poll(() => JSON.stringify(stored().map_moments ?? null), { timeout: 15_000 }).not.toBe(before);
      await page.screenshot({ path: `${OUT}/composer-02-later.png` });
      const earlier = bar.getByTestId("moment-earlier");
      await expect(earlier).toBeEnabled();
      const after = JSON.stringify(stored().map_moments ?? null);
      await earlier.click();
      await expect.poll(() => JSON.stringify(stored().map_moments ?? null), { timeout: 15_000 }).not.toBe(after);
    }
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
  }
  expect(moved).toBeTruthy();
  expect(refused).toBe(true);

  // A box's fill and picture.
  await map.locator(`[data-box-head="${key}"]`).click({ position: { x: 200, y: 20 } });
  await bar.getByTestId("moment-more").click();
  await page.getByRole("menuitemcheckbox", { name: "Green fill" }).click();
  await expect.poll(() => (stored().map_boxes as Record<string, { fill?: string }>)[key]?.fill, { timeout: 15_000 }).toBe("green");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("moment-more-menu")).toHaveCount(0);
  await bar.locator("[data-picture-input]").setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: PNG });
  await expect.poll(() => Boolean((stored().map_boxes as Record<string, { picture?: unknown }>)[key]?.picture), { timeout: 20_000 }).toBe(true);
  // The background.
  await page.getByTestId("moment-background").click();
  await page.getByTestId("moment-background-menu").getByRole("radio", { name: "Slate" }).click();
  await expect.poll(() => stored().map_canvas, { timeout: 15_000 }).toBe("slate");
  await page.keyboard.press("Escape");
  const green = await map.locator(`[data-map-box="${key}"]`).evaluate((el) => getComputedStyle(el).backgroundColor);
  await page.screenshot({ path: `${OUT}/composer-03-edited.png` });

  // A reload shows them.
  await page.reload({ waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
  const lens = page.getByRole("button", { name: "Map", exact: true }).first();
  if ((await lens.getAttribute("aria-pressed")) !== "true") await lens.click();
  const again = page.getByRole("region", { name: "Map of the build" });
  await again.waitFor({ timeout: 30_000 });
  await page.waitForTimeout(600);
  await expect(again.locator(`[data-map-box="${key}"]`)).toHaveCSS("background-color", green);
  await page.screenshot({ path: `${OUT}/composer-04-reloaded.png` });

  // Undo takes the last edit back.
  await page.getByTestId("moment-background").click();
  await page.getByTestId("moment-background-menu").getByRole("radio", { name: "Paper" }).click();
  await expect.poll(() => stored().map_canvas, { timeout: 15_000 }).toBe("paper");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Undo: Changed the Map's background" }).click();
  await expect.poll(() => stored().map_canvas, { timeout: 15_000 }).toBe("slate");
  const composed = await rowsOf(again);

  // Post the draft, its Map shown on the build page (a Map made in the composer starts off it); the build page draws the same Map.
  await page.getByRole("button", { name: "Map options" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Show on build page" }).click();
  await expect.poll(() => (stored().map as { onBuildPage?: boolean } | undefined)?.onBuildPage, { timeout: 15_000 }).toBe(true);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Post", exact: true }).first().click();
  const checklist = page.getByRole("dialog");
  await expect(checklist).toBeVisible();
  await page.screenshot({ path: `${OUT}/composer-05-post.png` });
  await checklist.getByRole("button", { name: "Post", exact: true }).click();
  // Then the confirmation: what goes public, and Post again.
  const confirm = page.getByRole("dialog").filter({ hasText: "Visible to anyone with the link" });
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Post", exact: true }).click();
  await expect.poll(() => (db.tables.get("builds")?.find((row) => row.id === id) as { status: string }).status, { timeout: 20_000 }).toBe("published");
  await openBuildPage(page, "iht");
  const posted = await openBuildMap(page, false);
  expect(await rowsOf(posted)).toEqual(composed);
  await expect(posted.locator(`[data-map-box="${key}"]`)).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await posted.screenshot({ path: `${OUT}/composer-06-posted.png` });

  expect(errors).toEqual([]);
  await ctx.close();
});
