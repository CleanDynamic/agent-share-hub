// RE-09 Part 4: how the prompts were written, in the composer and on the build page, on the real pages with the sample hub. Frames
// go to test-results/connector/, beside design/reference/your-ai/pictures/05-composer-written-from-the-output.jpg.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { FROM_OUTPUT, HOSTILE, installBreakdownWorld, type BreakdownWorld } from "./support/breakdownWorld";
import { CONNECTOR_NOW, IHT } from "./support/connectorWorld";

const OUT = "test-results/connector";
const COMPOSER = `/compose/${IHT.id}`;
const PAGE = `/b2/${IHT.slug}`;
type World = Parameters<typeof installBreakdownWorld>[1];

interface Opened { page: Page; world: BreakdownWorld; asked: string[]; answered: string[] }
async function open(browser: Browser, path: string, options: { width?: number; theme?: string; world: World; run: (at: Opened) => Promise<void> }): Promise<void> {
  const { width = 1440, theme = "dusk" } = options;
  const phone = width < 700;
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.addInitScript((name) => window.localStorage.setItem("bg-theme", name), theme);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  const asked: string[] = [];
  const answered: string[] = [];
  page.on("request", (request) => asked.push(`${request.url()} ${request.postData() ?? ""}`));
  page.on("response", (response) => {
    if (/\/(rest|functions)\/v1\//.test(response.url())) response.text().then((text) => answered.push(text), () => undefined);
  });
  const world = await installBreakdownWorld(page, options.world);
  await page.clock.setFixedTime(new Date(CONNECTOR_NOW));
  await page.goto(path, { waitUntil: "load" });
  await options.run({ page, world, asked, answered });
  expect(errors).toEqual([]);
  await ctx.close();
}
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const draft = (quoted: number): World => ({ written: { build: "draft", quoted } });
const posted = (quoted: number, more: World = {}): World => ({ written: { build: "published", quoted }, ...more });

test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

test("the composer: one line for the prompts, the details a step holds, and a value taken out and put back", async ({ browser }) => {
  test.setTimeout(180_000);
  await open(browser, COMPOSER, { world: draft(3), run: async ({ page, world }) => {
    const written = world.prompts.length - 3;
    const line = page.getByRole("button", { name: `${written} prompts written by Claude from the output` });
    await expect(line).toBeVisible({ timeout: 45_000 });
    await expect(page.getByTestId("composed-values")).toContainText(`${written} written from the output`);
    await expect(page.getByTestId("composed-rebuilt")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Open the breakdown" })).toBeVisible();
    await line.click();
    const buttons = page.getByTestId("composed-from-output").getByRole("button", { name: /^Step/ });
    await expect(buttons).toHaveCount(written);
    await page.screenshot({ path: `${OUT}/re09-panel.png` });
    // The third written one is the sixth prompt.
    await buttons.nth(2).click();
    const said = page.getByTestId("from-output");
    await expect(said).toContainText("Written by Claude from the output", { timeout: 30_000 });
    await expect(page.getByText("Written by Claude", { exact: true })).toHaveCount(0);
    await said.getByRole("button", { name: `Holds ${FROM_OUTPUT.holds} details` }).click();
    await expect(page.getByTestId("held-details").getByRole("listitem")).toHaveCount(FROM_OUTPUT.holds);
    await page.screenshot({ path: `${OUT}/re09-details.png` });

    // An edit that takes out the exact format.
    const id = world.prompts[5];
    const stored = () => world.db.tables.get("build_nodes")!.find((node) => node.id === id)!;
    await page.getByTestId("details-panel").getByRole("button", { name: /^Edit/ }).first().click();
    const dialog = page.getByRole("dialog");
    const make = dialog.getByRole("button", { name: "Mark selection as a variable" });
    if (!(await make.isVisible())) await dialog.getByRole("button", { name: /Variables/ }).first().click();
    // The composer changes a prompt's words by a variable or a suggestion. Half the format made a variable takes it out.
    await dialog.getByTestId("full-prompt-text").evaluate((box) => {
      const node = document.createTreeWalker(box, NodeFilter.SHOW_TEXT).nextNode()!;
      const at = node.textContent!.indexOf("DD/MM");
      window.getSelection()!.setBaseAndExtent(node, at, node, at + 5);
      box.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    });
    await make.click();
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(page.getByTestId("lost-value")).toHaveText(`This no longer says ${FROM_OUTPUT.exact} Put back`, { timeout: 15_000 });
    await expect(said).not.toContainText("Written by Claude from the output");
    expect(stored().source_ref).toMatchObject({ composed: { edited: true } });
    await page.screenshot({ path: `${OUT}/re09-lost.png` });
    expect((stored().payload as { text: string }).text).toContain("{DD/MM}/YYYY");
    await page.getByTestId("lost-value").getByRole("button", { name: "Put back" }).click();
    await expect(page.getByTestId("lost-value")).toHaveCount(0);
    await expect.poll(() => (stored().payload as { text: string }).text).toContain(FROM_OUTPUT.exact);
  } });
});

test("the build page: the line in each form", async ({ browser }) => {
  test.setTimeout(180_000);
  const line = (page: Page) => page.getByTestId("build-composed-line");
  await Promise.all([
    open(browser, PAGE, { world: posted(0), run: async ({ page }) => {
      await expect(line(page)).toHaveText("Composed with Claude · prompts written from the output", { timeout: 45_000 });
    } }),
    open(browser, PAGE, { world: posted(3), run: async ({ page, world }) => {
      await expect(line(page)).toHaveText(`Composed with Claude · 3 prompts quoted, ${world.prompts.length - 3} written from the output`, { timeout: 45_000 });
      await page.screenshot({ path: `${OUT}/re09-line.png` });
    } }),
    open(browser, PAGE, { world: { written: { build: "published", quoted: 3, before: true } }, run: async ({ page }) => {
      await expect(line(page)).toHaveText("Composed with Claude", { timeout: 45_000 });
    } }),
  ]);
});

test("signed out: a step says it quietly, and nothing the page asks for is the breakdown's", async ({ browser }) => {
  test.setTimeout(180_000);
  await open(browser, PAGE, { world: posted(3, { signedOut: true }), run: async ({ page, world, asked, answered }) => {
    await expect(page.getByTestId("build-composed-line")).toContainText("written from the output", { timeout: 45_000 });
    // Not on a tile, and not on the page but for the line.
    await expect(page.getByText("Written from the output", { exact: true })).toHaveCount(0);
    const session = page.getByTestId("session-facts");
    const step = page.locator(`[data-node-id="${world.prompts[5]}"]`).first();
    for (let at = 0; at < (await session.count()) && !(await step.isVisible()); at += 1) await session.nth(at).click();
    await step.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Written from the output", { exact: true }).first()).toBeVisible({ timeout: 45_000 });
    await page.screenshot({ path: `${OUT}/re09-step.png` });
    expect(asked.filter((one) => /\/(rest|functions)\/v1\//.test(one) && /breakdown/i.test(one))).toEqual([]);
    const all = answered.join("\n");
    for (const never of [FROM_OUTPUT.detail, "src/engine.ts", "Lose £1 of the residence band", HOSTILE.slice(0, 20)]) expect(all).not.toContain(never);
  } });
});

test("a long build: its parts, sessions and step viewer hold", async ({ browser }) => {
  test.setTimeout(240_000);
  await Promise.all([1440, 390].map((width) => open(browser, PAGE, { width, world: { written: { build: "published", quoted: 0, times: 12 } }, run: async ({ page, world }) => {
    expect(world.prompts.length).toBe(96);
    const sessions = page.getByTestId("session-facts");
    await expect(sessions.first()).toBeVisible({ timeout: 45_000 });
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `${OUT}/re09-long-${width}.png` });
    await sessions.first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${OUT}/re09-long-sessions-${width}.png` });
    const node = world.db.tables.get("build_nodes")!.find((row) => row.id === world.prompts.at(-1))!;
    const last = page.locator(`[data-session-key="${(node.payload as { session: string }).session}"]`).getByTestId("session-facts");
    await last.scrollIntoViewIfNeeded();
    await last.click();
    const step = page.locator(`[data-node-id="${world.prompts.at(-1)}"]`).first();
    await step.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/re09-long-end-${width}.png` });
    await step.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("step-viewer").getByText("Written from the output").first()).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/re09-long-viewer-${width}.png` });
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  } })));
});

for (const theme of ["dusk", "exhibition"]) {
  test(`every width, ${theme}`, async ({ browser }) => {
    test.setTimeout(240_000);
    await Promise.all([1440, 1180, 900, 390].map(async (width) => {
      await open(browser, PAGE, { width, theme, world: posted(3), run: async ({ page }) => {
        await expect(page.getByTestId("build-composed-line")).toContainText("3 prompts quoted", { timeout: 45_000 });
        await page.waitForTimeout(500);
        expect(await sideways(page)).toBeLessThanOrEqual(0);
        await page.screenshot({ path: `${OUT}/re09-build-${theme}-${width}.png` });
      } });
      await open(browser, COMPOSER, { width, theme, world: draft(3), run: async ({ page }) => {
        const panel = page.getByTestId("composed-panel");
        if (width >= 1180) await expect(panel).toBeVisible({ timeout: 45_000 });
        else await expect(page.getByTestId("sandbox-build-head-row")).toBeVisible({ timeout: 45_000 });
        await page.waitForTimeout(500);
        expect(await sideways(page)).toBeLessThanOrEqual(0);
        await page.screenshot({ path: `${OUT}/re09-composer-${theme}-${width}.png` });
      } });
    }));
  });
}
