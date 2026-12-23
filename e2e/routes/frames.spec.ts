// The frames for design/reference/routes, copied from design/reference/routes/source/frames.spec.ts.txt (RT-00 Part 3).
// Skipped unless RT_FRAMES=1, so CI never runs it. It needs the dev server.
//
// The overlay is read from, and the pictures written to, the reference folder. Each later RT prompt adds its own walk under
// e2e/routes/ that takes its real pictures.
import { test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS, seedFor } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

test.skip(process.env.RT_FRAMES !== "1", "Set RT_FRAMES=1 to take the routes frames.");

/** The overlay script `rt.js.txt` installs on the page, read loosely: it is reference tooling, not product code. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RtWindow = Window & { RT: any; [key: string]: any };

const REFERENCE = join(process.cwd(), "design/reference/routes");
const OUT = join(REFERENCE, "pictures");
const RTJS = () => readFileSync(join(REFERENCE, "source/rt.js.txt"), "utf8");
const shot = (page: Page, n: string) => page.screenshot({ path: `${OUT}/${n}.png` });
test("composer", async ({ browser }) => {
  test.setTimeout(400_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
  await installFakeDb(page, draftSeed("iht")); await servePictures(page); await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 }); await page.waitForTimeout(2500);
  await page.addScriptTag({ content: RTJS() });
  const h = page.getByTestId("session-head").nth(2); await h.scrollIntoViewIfNeeded();
  const six = page.getByTestId("step-card").filter({ hasText: /write src\/engine\/iht\.ts/ }).first();
  for (let i = 0; i < 3 && !(await six.count()); i++) { await h.locator("button").first().click(); await page.waitForTimeout(1500); }
  await six.scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
  const bb = await six.boundingBox(); await page.evaluate((y) => window.scrollBy(0, y - 330), bb!.y); await page.waitForTimeout(500);
  await six.click({ position: { x: 300, y: 12 } }); await page.waitForTimeout(1500);
  await page.evaluate(() => { (document.activeElement as HTMLElement)?.blur(); });
  await shot(page, "t6");
  await page.evaluate(() => { const w = window as unknown as RtWindow; const card = [...document.querySelectorAll('[data-testid="step-card"]')].find((c) => /write src\/engine\/iht\.ts/.test(c.textContent || ""))!; const head = [...document.querySelectorAll('[data-testid="session-head"]')][2]; w.RT.step(card, document.querySelector('[data-testid="sandbox-details-slot"]'), head); });
  await page.waitForTimeout(800); await shot(page, "p6");
  await page.evaluate(() => (window as unknown as RtWindow).RT.modelPicker(document.querySelector('[data-testid="sandbox-details-slot"]')));
  await page.waitForTimeout(800); await shot(page, "p7");
  await page.reload({ waitUntil: "load" }); await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 }); await page.waitForTimeout(2500);
  await page.addScriptTag({ content: RTJS() });
  await page.getByTestId("title-add").click(); await page.waitForTimeout(700);
  // TR-10: under More types, which stays open once opened.
  if ((await page.getByTestId("add-more-types").getAttribute("aria-expanded")) === "false") await page.getByTestId("add-more-types").click();
  await page.getByRole("menuitem", { name: /^Tool/ }).first().click().catch(async () => { await page.getByText("Tool", { exact: true }).first().click(); }); await page.waitForTimeout(900);
  await page.getByText("Select a tool").click(); await page.waitForTimeout(700);
  await page.keyboard.type("Higgsfield"); await page.waitForTimeout(800);
  await shot(page, "t1");
  await page.evaluate(() => (window as unknown as RtWindow).RT.picker()); await page.waitForTimeout(800); await shot(page, "p1");
  await page.keyboard.press("Control+a"); await page.keyboard.type("GitHub"); await page.waitForTimeout(500); await page.keyboard.press("Enter"); await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Next" }).click(); await page.waitForTimeout(700);
  await page.getByText("MCP server", { exact: true }).first().click(); await page.waitForTimeout(500);
  await page.mouse.move(5, 5); await shot(page, "t2");
  for (const [fn, n] of [["connection", "p2"], ["models", "p3"], ["customServer", "p4"], ["pasteConfig", "p5"], ["anotherModel", "p8"]] as const) {
    await page.evaluate((f) => { const w = window as unknown as RtWindow; w.RT.clone(); w.RT[f](); }, fn); await page.waitForTimeout(700); await shot(page, n);
    await page.evaluate(() => (window as unknown as RtWindow).RT.unclone());
  }
});
test("reader", async ({ browser }) => {
  test.setTimeout(300_000);
  for (const [nm, vw, vh, mob] of [["d", 1440, 900, false], ["p", 390, 844, true]] as const) {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, colorScheme: "dark", isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 2 : 1 });
    const page = await ctx.newPage();
    await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
    await installFakeDb(page, seedFor("iht")); await servePictures(page); await signIn(page);
    await page.goto(`/b2/${(MAP_VISUALISER_BUILDS.iht.build as unknown as Record<string, string>).slug}`, { waitUntil: "load" });
    await page.waitForSelector('[data-testid="build-phone-head"], [data-testid="build-title-block"]', { timeout: 90_000 }); await page.waitForTimeout(2500);
    await page.addScriptTag({ content: RTJS() });
    const sh = page.getByText("Opus 5.5 · 25 Nov · 4 steps").first(); await sh.scrollIntoViewIfNeeded(); await sh.click(); await page.waitForTimeout(1500);
    const t = page.getByText("Write the engine from the rules table").first();
    await t.scrollIntoViewIfNeeded(); await page.waitForTimeout(500);
    const pos = async () => { const bb = await page.getByText("Session 3 ·", { exact: false }).first().boundingBox(); await page.evaluate((y) => window.scrollBy(0, y - (innerWidth < 700 ? 100 : 70)), bb!.y); await page.waitForTimeout(600); };
    await pos(); await shot(page, `t9${nm}`);
    await page.evaluate(() => { const t = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && e.textContent?.trim() === "Write the engine from the rules table")!; let c = t as Element; while (c.parentElement && !((c.textContent || "").includes("6.2") && (c.textContent || "").includes("Show all"))) c = c.parentElement; (window as unknown as RtWindow).RT.reader(c); });
    await page.waitForTimeout(800); await pos(); await shot(page, `p9${nm}`);
    await ctx.close();
  }
});
