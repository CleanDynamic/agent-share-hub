// The frames for design/reference/classification. Copy to e2e/classification/frames.spec.ts (CL-00 Part 3), with
// cl.js.txt and wd.js.txt beside it as cl.js and wd.js. Skipped unless CL_FRAMES=1.
//
// With the overlays: the proposed pictures as they were drawn on 16 December 2026.
// Without them (CL_OVERLAY=0): the real screens, to read beside the reference once the series has run.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const HERE = join(process.cwd(), "e2e/classification");
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

test.skip(process.env.CL_FRAMES !== "1", "Set CL_FRAMES=1 to take the classification frames.");

const OUT = "test-results/classification";
const OVERLAY = process.env.CL_OVERLAY !== "0";
const JS = () => readFileSync(join(HERE, "cl.js"), "utf8") + "\n" + readFileSync(join(HERE, "wd.js"), "utf8");
/** The two overlay scripts' globals, as `cl.js` and `wd.js` set them. */
type Overlays = Record<"CL" | "WD", Record<string, () => void>>;
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png` });

test("cards, reader, filters and table", async ({ browser }) => {
  test.setTimeout(300_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto("/dev/kit/pages/vision-builds-classification?theme=dusk&viewport=desktop", { waitUntil: "load" });
  await page.waitForTimeout(3000);
  await shot(page, "03-today-cards");
  if (OVERLAY) {
    await page.addScriptTag({ content: JS() });
    await page.evaluate(() => { (window as unknown as Overlays).CL.cards(); (window as unknown as Overlays).WD.cards(); });
    await page.waitForTimeout(600);
    await shot(page, "03-proposed-cards");
    await page.setViewportSize({ width: 1440, height: 1500 });
    await page.evaluate(() => (window as unknown as Overlays).WD.reader());
    await page.waitForTimeout(600);
    await shot(page, "04-proposed-reader");
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/dev/kit/pages/vision-builds-table?theme=dusk&viewport=desktop", { waitUntil: "load" });
  await page.waitForTimeout(3000);
  await shot(page, "05-today-table");
  await page.setViewportSize({ width: 1440, height: 2000 });
  await page.getByRole("button", { name: /^Filters/ }).first().click();
  await page.waitForTimeout(1200);
  await shot(page, "02-today-filters");
  if (OVERLAY) {
    await page.addScriptTag({ content: JS() });
    await page.evaluate(() => (window as unknown as Overlays).WD.filters());
    await page.waitForTimeout(600);
    await shot(page, "02-proposed-filters");
    await page.evaluate(() => document.querySelectorAll("[data-wd]").forEach((n) => n.remove()));
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => (window as unknown as Overlays).CL.table());
    await page.waitForTimeout(500);
    await shot(page, "05-proposed-table");
  }
});

test("the classification window", async ({ browser }) => {
  test.setTimeout(300_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 2240 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
  await installFakeDb(page, draftSeed("iht"));
  await servePictures(page);
  await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });
  await page.waitForTimeout(2500);
  await page.getByRole("button", { name: "Classification", exact: true }).click();
  await page.waitForTimeout(2000);
  await shot(page, "01-today-editor");
  if (OVERLAY) {
    await page.addScriptTag({ content: JS() });
    await page.evaluate(() => (window as unknown as Overlays).WD.editor());
    await page.waitForTimeout(800);
    await shot(page, "01-proposed-editor");
  }
});

/* CL-07: the real windows, to read beside `01-proposed-editor.jpg` and `04-proposed-reader.jpg`. */
for (const [name, viewport] of [["1440", { width: 1440, height: 2240 }], ["390", { width: 390, height: 844 }]] as const) {
  test(`CL-07 the builder's window at ${name}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const phone = viewport.width < 768;
    const ctx = await browser.newContext({ viewport, colorScheme: "dark", deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone });
    const page = await ctx.newPage();
    await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
    await installFakeDb(page, draftSeed("iht"));
    await servePictures(page);
    await signIn(page);
    await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
    if (phone) {
      await page.getByTestId("phone-title").waitFor({ timeout: 90_000 });
      await page.getByRole("button", { name: "More", exact: true }).first().click();
      await page.getByRole("button", { name: "Classification" }).or(page.getByRole("menuitem", { name: "Classification" })).first().click();
    } else {
      await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });
      await page.getByRole("button", { name: "Classification", exact: true }).click();
    }
    const body = page.getByTestId("card-body");
    await body.waitFor();
    await page.waitForTimeout(800);
    await shot(page, `cl07-builder-${name}-opened`);
    for (const choice of ["Tax", "Work"]) await body.getByRole("button", { name: choice, exact: true }).click();
    await body.getByRole("checkbox").first().click();
    await expect(body.getByRole("checkbox").first()).toBeChecked({ timeout: 15_000 });
    await body.getByRole("button", { name: /^Code changes:/ }).click();
    await body.getByRole("button", { name: "No code changes needed", exact: true }).click();
    await body.getByRole("button", { name: /^Code changes:/ }).click();
    await page.waitForTimeout(1200);
    await body.evaluate((element) => (element.closest("[data-ui='modal-sheet']")?.parentElement ?? element).scrollTo(0, 0));
    await shot(page, `cl07-builder-${name}`);
  });
}

for (const [name, viewport] of [["1440", { width: 1440, height: 1500 }], ["390", { width: 390, height: 844 }]] as const) {
  test(`CL-07 the reader's window at ${name}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const phone = viewport.width < 768;
    const ctx = await browser.newContext({ viewport, colorScheme: "dark", deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone });
    const page = await ctx.newPage();
    await page.goto(`/dev/kit/pages/vision-builds-classification?theme=dusk&viewport=${phone ? "mobile" : "desktop"}`, { waitUntil: "load" });
    await page.getByRole("button", { name: "Open Classification: Account research brief" }).click({ timeout: 60_000 });
    await page.getByTestId("classification-window-body").waitFor();
    await page.waitForTimeout(800);
    await shot(page, `cl07-reader-${name}`);
  });
}
