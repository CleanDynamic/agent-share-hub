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
import { AMARA, PRIYA, TOM, buildSessions, media, nodeTypes, nodes, posted } from "../build-page/build";
import { visionBuildsCounts } from "../../src/dev/fixtures/vision/builds-counts";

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
for (const [name, viewport] of [["1440", { width: 1440, height: 2240 }], ["1180", { width: 1180, height: 2240 }], ["900", { width: 900, height: 2240 }], ["390", { width: 390, height: 844 }]] as const) {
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

for (const [name, viewport] of [["1440", { width: 1440, height: 1500 }], ["1180", { width: 1180, height: 1500 }], ["900", { width: 900, height: 1500 }], ["390", { width: 390, height: 844 }]] as const) {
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

/* CL-08: the Filters window and the phone's sheet, to read beside `02-proposed-filters.jpg`. */
for (const [name, width, height] of [["1440", 1440, 2000], ["1180", 1180, 2000], ["900", 900, 2000], ["390", 390, 844]] as const) {
  test(`CL-08 the filters at ${name}`, async ({ browser }) => {
    test.setTimeout(110_000);
    const phone = width < 768;
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: "dark", ...(phone ? { isMobile: true, hasTouch: true, reducedMotion: "reduce" as const } : null) });
    const page = await ctx.newPage();
    if (phone) {
      /* The phone's button is in the bar's More sheet, which only the real page has: its counts are the sample's. */
      await page.route(/\/rest\/v1\//, (route) => {
        const counted = route.request().url().includes("/rpc/classification_facets");
        return route.fulfill({ status: 200, contentType: "application/json", headers: { "content-range": "*/18" }, body: JSON.stringify(counted ? Object.entries(visionBuildsCounts).map(([value, count]) => ({ value, count })) : []) });
      });
      await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
      await page.goto("/builds?f=field:marketing-and-sales&f=stack:ai-applications.claude-code&f=action:sends-nothing", { waitUntil: "load" });
      /* Known and older than this series: the loading shape empties the bar's More as it fades out. With reduced motion it does not fade. */
      await page.waitForTimeout(2500);
      await page.getByRole("button", { name: "More", exact: true }).first().click();
    } else await page.goto("/dev/kit/pages/vision-builds-table?theme=dusk&viewport=desktop", { waitUntil: "load" });
    await page.getByRole("button", { name: /^Filters/ }).first().click();
    const dialog = page.getByRole("dialog", { name: "Filters" });
    await expect(dialog.getByRole("heading", { name: /^Result/ })).toBeVisible();
    await page.waitForTimeout(500);
    await shot(page, `cl-08-filters-${name}`);
    await dialog.getByRole("button", { name: /^Techniques/ }).click();
    await dialog.getByRole("heading", { name: /^Techniques/ }).scrollIntoViewIfNeeded();
    await shot(page, `cl-08-filters-${name}-more`);
    const find = dialog.getByRole("searchbox", { name: "Find a filter" });
    await find.fill("LoRA");
    await expect(dialog.getByRole("checkbox", { name: /Training an adapter/ })).toBeVisible();
    await shot(page, `cl-08-filters-${name}-lora`);
    await find.fill("Supabase auth");
    await expect(dialog.getByRole("checkbox", { name: /Supabase · Authentication/ })).toBeVisible();
    await find.fill("");
    await dialog.getByRole("button", { name: /^Rebuilds and likes/ }).click();
    await page.waitForTimeout(200);
    await shot(page, `cl-08-filters-${name}-rebuilds`);
    await ctx.close();
  });
}

/* CL-09: the cards and the table, to read beside `03-proposed-cards.jpg` and `05-proposed-table.jpg`. */
for (const width of [1440, 1180, 900, 390]) {
  test(`CL-09 the cards at ${width}`, async ({ browser }) => {
    test.setTimeout(110_000);
    const phone = width < 768;
    const ctx = await browser.newContext({ viewport: { width, height: phone ? 844 : 1100 }, deviceScaleFactor: 2, colorScheme: "dark", ...(phone ? { isMobile: true, hasTouch: true } : null) });
    const page = await ctx.newPage();
    await page.goto(`/dev/kit/pages/vision-builds-classification?theme=dusk&viewport=${phone ? "mobile" : "desktop"}`, { waitUntil: "load" });
    await page.getByRole("button", { name: /^Open Classification: / }).first().waitFor({ timeout: 60_000 });
    await page.waitForTimeout(800);
    await shot(page, `cl-09-cards-${width}`);
    if (!phone) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/dev/kit/pages/vision-builds-table?theme=dusk&viewport=desktop", { waitUntil: "load" });
      await page.getByRole("columnheader", { name: /Subject/ }).first().waitFor({ timeout: 60_000 });
      await page.waitForTimeout(800);
      await shot(page, `cl-09-table-${width}`);
    }
    await ctx.close();
  });
}

/* CL-11: the build page's section, with CL-10's rows, and a feed card on Home. */
const CLASSIFIED = {
  version: 2,
  declared: {
    field: [{ id: "finance" }],
    task: [{ id: "analyse.quantitative-analysis", primary: true }],
    stack: [], setting: [], data: [], age: null,
    code_changes: [{ id: "no-code-changes-needed" }],
    payment: [{ id: "no-paid-service-required" }],
    based_on: [{ id: "a-paper-s-method", target: "LoRA (Hu and others, 2021)", changed: "A smaller rank, and our own examples" }],
    states: {},
  },
  derived: {
    built: { values: ["web-app"], from: ["s1"] },
    technique: { values: ["lora-training", "qlora-training", "prompt-chain"], from: ["s1", "s2", "s3"] },
    stack: { values: ["models.gpt", "languages.python"], from: ["s1", "s2"], relations: { "models.gpt": "used", "languages.python": "used" }, models: ["gpt-oss-120b"] },
    "where-it-ran": { values: ["on-your-device"], from: ["s2"] },
    lifecycle: { values: ["model-adaptation"], from: ["s2"] },
    compute: { values: ["nvidia-gpu"], from: ["s2"] },
  },
  disputes: {}, questions_dismissed: [],
};

for (const width of [1440, 1180, 900, 390]) {
  test(`CL-11 the build page section and a feed card at ${width}`, async ({ browser }) => {
    test.setTimeout(150_000);
    const phone = width < 768;
    const ctx = await browser.newContext({ viewport: { width, height: phone ? 844 : 1000 }, deviceScaleFactor: 2, colorScheme: "dark", ...(phone ? { isMobile: true, hasTouch: true } : null) });
    const page = await ctx.newPage();
    await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
    await installFakeDb(page, { node_types: nodeTypes, profiles: [AMARA, PRIYA, TOM], builds: [{ ...posted, classification: CLASSIFIED, facets: [] }], build_nodes: nodes, build_sessions: buildSessions, build_media: media });
    await servePictures(page);
    await page.goto(`/b2/${posted.slug}`, { waitUntil: "load" });
    await page.waitForSelector('[data-testid="build-title-block"], [data-testid="build-phone-head"]', { timeout: 60_000 });
    const section = page.getByRole("region", { name: "Classification" });
    await section.waitFor({ timeout: 60_000 });
    await section.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await section.screenshot({ path: `${OUT}/cl-11-section-${width}.png` });
    await expect(section.getByText("LoRA (Hu and others, 2021)").first()).toBeVisible();
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(wide).toBeLessThanOrEqual(0);

    const home = await ctx.newPage();
    await home.goto(`/dev/kit/pages/vision-home?theme=dusk&viewport=${phone ? "mobile" : "desktop"}`, { waitUntil: "load" });
    await home.waitForTimeout(3000);
    await shot(home, `cl-11-feed-${width}`);
    await ctx.close();
  });
}
