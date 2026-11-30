/* MS-15 Part 3 — the map sandbox end to end, in a real browser, against the dev fixtures (no database: `installStub` answers
 * every request, as the other audit specs do).
 *
 * WHERE. The composer and the build page need a database, so the flows run on `/dev/map-sandbox`, which draws the same
 * `MapEditor` the composer's Map view draws (on the `supportInbox` fixture, its steps kept on the page and every write counted
 * in "Nothing written yet."), and with `?mode=page` the build page's own map, `ReaderMap`.
 *
 * Run with `npx playwright test --config=playwright.audit.config.ts map-sandbox` (the config starts Vite itself). */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { devices, expect, test, type Locator, type Page } from "@playwright/test";

import { installStub } from "./support/harness";

const EXAMPLES = join(process.cwd(), "design", "reference", "sandbox", "examples");
const FOR_CHAT = readFileSync(join(EXAMPLES, "support-inbox-triage.for-chat.md"), "utf8");
const MAP_FILE = readFileSync(join(EXAMPLES, "support-inbox-triage.map.md"), "utf8");

const S1 = "m-box-typed-s1";
const S2 = "m-box-typed-s2";
const S3 = "m-box-typed-s3";

const box = (page: Page, id: string) => page.locator(`[data-testid="map-box"][data-box-id="${id}"]`);
const tile = (page: Page, id: string) => page.locator(`[data-testid="map-tile"][data-tile-id="${id}"]`);
const said = (page: Page) => page.getByTestId("build-announcer");
const saves = (page: Page) => page.getByTestId("map-sandbox-saves");

/** Each box's tiles, in the order the page draws the boxes. */
const boxesOf = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-testid="map-box"]')].map((el) => ({ id: el.dataset.boxId as string, tiles: [...el.querySelectorAll<HTMLElement>('[data-testid="map-tile"]')].map((t) => t.dataset.tileId as string) })));

/** The tiles in bands, worked out from where they are drawn, by README Decision 8 (`shareBand` in `mapOrder.ts`). */
const bandsOf = (page: Page) =>
  page.evaluate(() => {
    const rects = [...document.querySelectorAll<HTMLElement>('[data-testid="map-tile"]')].map((el) => ({ id: el.dataset.tileId as string, rect: el.getBoundingClientRect() }));
    const share = (a: DOMRect, b: DOMRect) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.height, b.height) / 2 + 0.5;
    const bands: { id: string; rect: DOMRect }[][] = [];
    for (const item of [...rects].sort((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left)) {
      const last = bands[bands.length - 1];
      if (last && last.every((member) => share(member.rect, item.rect))) last.push(item);
      else bands.push([item]);
    }
    return bands.map((band) => band.sort((a, b) => a.rect.left - b.rect.left).map((item) => item.id));
  });

async function openMaker(page: Page) {
  await installStub(page);
  await page.goto("/dev/map-sandbox?fixture=supportInbox", { waitUntil: "load" });
  await page.waitForSelector('[data-testid="map-canvas"]:not([data-measuring])');
}

/** Select a box with a click on its head, as a maker does. */
async function selectBox(page: Page, id: string) {
  await box(page, id).getByTestId("map-box-head").click({ position: { x: 30, y: 10 } });
}

/** Press on `from`, move to `to` in steps, rest there `rest` ms, and hand back what the canvas says before the release. */
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, rest = 150) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 10, from.y + 10, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.waitForTimeout(rest);
}
const centreOf = async (locator: Locator) => {
  const rect = (await locator.boundingBox()) as { x: number; y: number; width: number; height: number };
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
};

test.describe("MS-15 · the map sandbox end to end", () => {
  test("1. plain map: 9 tiles, read in bands, nothing written until a change", async ({ page }) => {
    await openMaker(page);
    await expect(page.getByTestId("map-tile")).toHaveCount(9);
    expect(await boxesOf(page)).toEqual([
      { id: S1, tiles: ["p1", "f2", "p3"] },
      { id: S2, tiles: ["p4", "c5", "k6"] },
      { id: S3, tiles: ["a7", "t8"] },
      { id: "m-result-r9", tiles: ["r9"] },
    ]);
    // 1 and 4, then 2 and 5, then 3, then 6 (Code 5's card is taller than File 2's, so 6 sits too low to share 3's band), then 7, 8 and 9.
    expect(await bandsOf(page)).toEqual([["p1", "p4"], ["f2", "c5"], ["p3"], ["k6"], ["a7"], ["t8"], ["r9"]]);
    await expect(saves(page)).toHaveText("Nothing written yet.");
    // Selecting and opening menus write nothing; a change does.
    await selectBox(page, S1);
    await expect(saves(page)).toHaveText("Nothing written yet.");
    await page.getByTestId("map-more").click();
    await page.getByRole("menuitemradio", { name: "Blue fill" }).click();
    await expect(saves(page)).toHaveText("Written once.");
  });

  test("2. shaping and moving: split S1, tile 3 into the new half, tile 6 refused above tile 5, swap S1 and S2, undo twice", async ({ page }) => {
    await openMaker(page);
    await selectBox(page, S1);
    await page.keyboard.press("s");
    // Top and bottom splits at once; the new half is empty and says where its tiles come from.
    await page.getByTestId("map-split-down").click();
    await expect(said(page)).toHaveText("Box · S1 split top and bottom.");
    const fresh = page.locator('[data-testid="map-box"]:has([data-testid="map-empty-hint"])');
    await expect(fresh).toHaveCount(1);
    const freshId = (await fresh.getAttribute("data-box-id")) as string;

    await tile(page, "p3").scrollIntoViewIfNeeded();
    const p3 = (await tile(page, "p3").boundingBox()) as { x: number; y: number; width: number; height: number };
    await drag(page, { x: p3.x + p3.width * 0.6, y: p3.y + p3.height / 2 }, await centreOf(box(page, freshId)));
    await expect(page.getByTestId("map-drop-outline")).toHaveAttribute("data-place", `into:${freshId}:`);
    await page.mouse.up();
    await expect(said(page)).toContainText("Prompt 3 moved into");
    expect((await boxesOf(page)).find((each) => each.id === freshId)?.tiles).toEqual(["p3"]);

    // Tile 6 above tile 5: never offered; resting there says why, and the drop changes nothing.
    const before = await boxesOf(page);
    const k6 = (await tile(page, "k6").boundingBox()) as { x: number; y: number; width: number; height: number };
    const c5 = (await tile(page, "c5").boundingBox()) as { x: number; y: number; width: number; height: number };
    await drag(page, { x: k6.x + k6.width * 0.6, y: k6.y + k6.height / 2 }, { x: c5.x + c5.width / 2, y: c5.y + 4 }, 900);
    await expect(page.getByTestId("map-refusal")).toHaveText("Check 6 tests Code 5, so it can't come before it.");
    await page.mouse.up();
    await expect(said(page)).toHaveText("Not moved.");
    expect(await boxesOf(page)).toEqual(before);

    // S1 dropped on S2's middle swaps them.
    const head = (await box(page, S1).getByTestId("map-box-head").boundingBox()) as { x: number; y: number };
    await drag(page, { x: head.x + 30, y: head.y + 10 }, await centreOf(box(page, S2)));
    await expect(page.getByTestId("map-drop-outline")).toHaveAttribute("data-place", `swap:${S2}:`);
    await page.mouse.up();
    await expect(said(page)).toHaveText("Classify and Refund rules swapped.");
    expect((await boxesOf(page)).slice(0, 2).map((each) => each.id)).toEqual([S2, S1]);

    // Undo twice: the swap, then the move.
    await page.getByTestId("map-canvas-column").focus();
    await page.keyboard.press("Control+z");
    await expect(said(page)).toHaveText("Undone: Classify and Refund rules swapped.");
    await page.keyboard.press("Control+z");
    await expect(said(page)).toContainText("Undone: Prompt 3 moved into");
    expect((await boxesOf(page)).find((each) => each.id === S1)?.tiles).toEqual(["p1", "f2", "p3"]);
    expect((await boxesOf(page)).find((each) => each.id === freshId)?.tiles).toEqual([]);
  });

  test("3. two-way: 1 and 4 are joined; 4 and 5 are refused", async ({ page }) => {
    await openMaker(page);
    await page.getByTestId("map-tool-arrow").click();
    await page.getByTestId("map-tool-two-way").click();
    await expect(page.getByTestId("map-two-way-tool")).toBeVisible();
    await drag(page, await centreOf(tile(page, "p1")), await centreOf(tile(page, "p4")));
    await page.mouse.up();
    await expect(page.getByTestId("map-two-way")).toHaveCount(1);
    await expect(tile(page, "p1")).toContainText("Happens at the same time as Prompt 4");
    await expect(tile(page, "p4")).toContainText("Happens at the same time as Prompt 1");
    await drag(page, await centreOf(tile(page, "p4")), await centreOf(tile(page, "c5")));
    await expect(page.getByTestId("map-refusal")).toHaveText("These happen one after the other.");
    await page.mouse.up();
    await expect(page.getByTestId("map-two-way")).toHaveCount(1);
  });

  test("4. style: S2 green, a paper background, Tidy, S3 collapsed and opened", async ({ page }) => {
    await openMaker(page);
    const grey = await box(page, S2).evaluate((el) => getComputedStyle(el).backgroundColor);
    await selectBox(page, S2);
    await page.getByTestId("map-more").click();
    await page.getByRole("menuitemradio", { name: "Green fill" }).click();
    await page.keyboard.press("Escape");
    await expect.poll(() => box(page, S2).evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(grey);

    await page.getByTestId("map-background").click();
    await page.getByTestId("map-background-menu").getByRole("radio", { name: "Paper" }).click();
    await page.keyboard.press("Escape");
    // Paper is #EDEDE8 (canvasRecipes' table).
    await expect.poll(() => page.getByTestId("map-canvas").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(237, 237, 232)");

    // The plain arrangement is already on the grid: Tidy says so and offers nothing to apply.
    await page.getByTestId("map-tidy").click();
    await expect(page.getByTestId("map-tidy-count")).toHaveText("Nothing to tidy.");
    await expect(page.getByTestId("map-tidy-apply")).toHaveCount(0);

    await selectBox(page, S3);
    await page.getByTestId("map-more").click();
    await page.getByTestId("map-collapse").click();
    await page.keyboard.press("Escape");
    await expect(box(page, S3).getByTestId("map-collapsed-facts")).toHaveText("7–8 · 2 tiles");
    await expect(box(page, S3).getByTestId("map-tile")).toHaveCount(0);
    await page.getByTestId("map-more").click();
    await page.getByTestId("map-collapse").click();
    await page.keyboard.press("Escape");
    await expect(said(page)).toHaveText("Draft and send opened.");
    await expect(box(page, S3).getByTestId("map-tile")).toHaveCount(2);
  });

  test("5. map file: Copy for chat, drop the example map, the check, Replace map, undo", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openMaker(page);
    await page.getByTestId("map-copy-for-chat").click();
    await page.getByTestId("map-copy-clipboard").click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("- Build: support-inbox-triage");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    // The fixture's text: the example's headings and tables in its words, the build named as the example names it.
    const headings = (text: string) => text.split("\n").filter((line) => /^#{1,4} /.test(line));
    const tables = (text: string) => text.split("\n").filter((line) => line.startsWith("|"));
    expect(headings(copied)).toEqual(headings(FOR_CHAT));
    expect(tables(copied)).toEqual(tables(FOR_CHAT));
    for (const line of ["- Made by: @neoscaleai", "- 9 tiles in 3 sessions and 2 parts"]) expect(copied).toContain(line);

    const boxesBefore = await page.getByTestId("map-box").count();
    const files = await page.evaluateHandle((text) => {
      const data = new DataTransfer();
      data.items.add(new File([text], "support-inbox-triage.map.md", { type: "text/markdown" }));
      return data;
    }, MAP_FILE);
    await page.dispatchEvent('[data-testid="map-canvas-column"]', "drop", { dataTransfer: files });
    const check = page.getByTestId("map-file-check");
    await expect(check).toBeVisible();
    await expect(check).toContainText("support-inbox-triage.map.md");
    await expect(check.getByTestId("map-file-preview")).toBeVisible();
    await expect(check.getByTestId("map-file-ticks")).toContainText("9 of 9 tiles placed");
    await expect(saves(page)).toHaveText("Nothing written yet.");

    await page.getByTestId("map-file-replace").click();
    await expect(said(page)).toHaveText("Map replaced. Undo brings the old one back.");
    // The structure of 01-finished-map.png: the text box over the two sessions side by side, then Draft and send, then the Result,
    // with the two-way arrow between 1 and 4.
    await expect(page.getByTestId("map-box")).toHaveCount(boxesBefore + 1);
    const names = await page.getByTestId("map-box").evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")));
    expect(names).toEqual(expect.arrayContaining(["Classify, Session 1", "Refund rules, Session 2", "Draft and send, Session 3", "Result, Session 3"]));
    await expect(page.getByTestId("map-two-way")).toHaveCount(1);
    // The file's boxes have ids of their own: found by name.
    const top = async (name: string) => ((await page.locator(`[data-testid="map-box"][aria-label="${name}"]`).boundingBox()) as { y: number }).y;
    expect(Math.abs((await top("Classify, Session 1")) - (await top("Refund rules, Session 2")))).toBeLessThan(1);
    expect(await top("Draft and send, Session 3")).toBeGreaterThan(await top("Classify, Session 1"));
    expect(await top("Result, Session 3")).toBeGreaterThan(await top("Draft and send, Session 3"));
    await expect(saves(page)).toHaveText("Written once.");

    await page.getByTestId("map-canvas-column").focus();
    await page.keyboard.press("Control+z");
    await expect(said(page)).toHaveText("Undone: Map replaced. Undo brings the old one back.");
    await expect(page.getByTestId("map-box")).toHaveCount(boxesBefore);
    await expect(page.getByTestId("map-two-way")).toHaveCount(0);
  });

  test("6. reader: the build page draws the saved map read-only", async ({ page }) => {
    await installStub(page);
    await page.goto("/dev/map-sandbox?fixture=supportInbox&mode=page&saved=1", { waitUntil: "load" });
    const map = page.getByTestId("reader-map");
    await expect(map.getByTestId("map-canvas")).toHaveAttribute("data-mode", "reader");
    await expect(map.getByTestId("map-tile")).toHaveCount(9);
    // The saved layout's paper background, and nothing that edits.
    await expect.poll(() => map.getByTestId("map-canvas").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(237, 237, 232)");
    await expect(page.getByTestId("map-toolbar")).toHaveCount(0);
    await expect(page.getByTestId("map-more")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Map options" })).toHaveCount(0);
    await expect(page.getByTestId("map-sandbox-saves")).toHaveCount(0);
  });

  test.describe("on a phone", () => {
    // The phone's viewport and touch, without its browser type (WebKit): the audit runs Chromium.
    const { defaultBrowserType: _webkit, ...phone } = devices["iPhone 13"];
    test.use(phone);
    test("6. reader: a phone stacks the saved map in reading order", async ({ page }) => {
      await installStub(page);
      await page.goto("/dev/map-sandbox?fixture=supportInbox&mode=page&saved=1", { waitUntil: "load" });
      const map = page.getByTestId("reader-map");
      await expect(map).toHaveAttribute("data-phone", "");
      await expect(map.getByTestId("map-stack")).toBeVisible();
      const order = await map.getByTestId("map-tile").evaluateAll((els) => els.map((el) => el.getAttribute("data-tile-id")));
      expect(order).toEqual(["p1", "f2", "p3", "p4", "c5", "k6", "a7", "t8", "r9"]);
      // One above the next: each box starts below the one before it.
      const tops = await map.locator("[data-box-id]").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
      expect(tops).toEqual([...tops].sort((a, b) => a - b));
      await expect(page.getByTestId("map-toolbar")).toHaveCount(0);
    });
  });

  test("7. keyboard only: Tab to a box, M, arrows to an allowed place, Enter; the move is announced", async ({ page }) => {
    await openMaker(page);
    let focused = "";
    for (let presses = 0; presses < 80 && focused !== "map-box"; presses += 1) {
      await page.keyboard.press("Tab");
      focused = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.testid ?? "");
    }
    expect(focused).toBe("map-box");
    expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.boxId)).toBe(S1);
    await page.keyboard.press("m");
    await expect(said(page)).toHaveText("Classify picked up. 5 places it can go: arrow keys move through them, Enter drops it, Escape puts it back.");
    // The first place to the right is blocked: the press says how many it skipped and why, then where it landed.
    await page.keyboard.press("ArrowRight");
    await expect(said(page)).toHaveText("Skipped 1 place. Prompt 3 uses Prompt 4, so it can't come before it. To the left of Refund rules. Enter drops it here.");
    await page.keyboard.press("ArrowRight");
    await expect(said(page)).toHaveText("In Refund rules's place, swapping the two. Enter drops it here.");
    await expect(saves(page)).toHaveText("Nothing written yet.");
    await page.keyboard.press("Enter");
    await expect(said(page)).toHaveText("Classify and Refund rules swapped.");
    expect((await boxesOf(page)).slice(0, 2).map((each) => each.id)).toEqual([S2, S1]);
    await expect(saves(page)).toHaveText("Written once.");
  });
});
