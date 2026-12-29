// RE-08 Part 4: a breakdown started, followed and answered on Drafts, on the real page with the sample hub. Frames go to
// test-results/connector/, beside design/reference/your-ai/pictures/01-start-on-drafts.jpg and 03-breakdown-on-drafts.jpg.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { BREAKDOWN_ID, HOSTILE, installBreakdownWorld, type BreakdownWorld } from "./support/breakdownWorld";
import { CONNECTOR_NOW } from "./support/connectorWorld";

const OUT = "test-results/connector";
const START = "Make a build from something finished";
const OPENED = `/drafts?breakdown=${BREAKDOWN_ID}`;

interface Opened { page: Page; errors: string[]; world: BreakdownWorld }
async function open(browser: Browser, path: string, options: { width?: number; theme?: string; world?: Parameters<typeof installBreakdownWorld>[1]; run?: (at: Opened) => Promise<void> } = {}): Promise<void> {
  const { width = 1440, theme = "dusk" } = options;
  const phone = width < 700;
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  await page.addInitScript((name) => window.localStorage.setItem("bg-theme", name), theme);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  const world = await installBreakdownWorld(page, options.world);
  await page.clock.setFixedTime(new Date(CONNECTOR_NOW));
  await page.goto(path, { waitUntil: "load" });
  await options.run?.({ page, errors, world });
  expect(errors).toEqual([]);
  await ctx.close();
}
const details = (page: Page) => page.getByRole("heading", { name: "214 details" });
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

test("starting: each answer to where it is", async ({ browser }) => {
  test.setTimeout(120_000);
  await open(browser, "/drafts", { run: async ({ page }) => {
    await page.getByRole("button", { name: START }).click({ timeout: 60_000 });
    const panel = page.getByTestId("start-from-finished");
    await panel.getByLabel("What did you make?").fill("the inheritance tax calculator");
    await panel.getByRole("button", { name: "On this computer" }).click();
    await expect(panel.getByTestId("request-text")).toHaveText(["/openbuilds make the inheritance tax calculator", "Use the openbuilds skill to make a build from the inheritance tax calculator."]);
    await page.screenshot({ path: `${OUT}/re08-start.png` });
    await panel.getByRole("button", { name: "Copy" }).first().click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("/openbuilds make the inheritance tax calculator");
    for (const [where, says] of [["In a repository", "Ask me which"], ["In a chat", "the chat or an export"], ["Somewhere else", "Ask me where it is"]]) {
      await panel.getByRole("button", { name: where }).click();
      const request = (await panel.getByTestId("request-text").textContent())!;
      expect(request).toContain('"the inheritance tax calculator"');
      expect(request).toContain(says);
      const q = encodeURIComponent(request);
      await expect(panel.getByRole("link", { name: "Open in Claude" })).toHaveAttribute("href", `https://claude.ai/new?q=${q}`);
      await expect(panel.getByRole("link", { name: "Open in ChatGPT" })).toHaveAttribute("href", `https://chatgpt.com/?prompt=${q}`);
      await expect(panel.getByRole("button", { name: "Copy" })).toBeVisible();
    }
  } });
});

test("starting with no coding tool connected says where to connect one", async ({ browser }) => {
  test.setTimeout(120_000);
  await open(browser, "/drafts", { world: { tools: false }, run: async ({ page }) => {
    await page.getByRole("button", { name: START }).click({ timeout: 60_000 });
    const panel = page.getByTestId("start-from-finished");
    await panel.getByRole("button", { name: "On this computer" }).click();
    await expect(panel.getByRole("link", { name: "Connect a tool" })).toHaveAttribute("href", "/connect");
    await expect(panel.getByTestId("request")).toHaveCount(0);
  } });
});

test("before the migration there is no button and no row", async ({ browser }) => {
  test.setTimeout(120_000);
  await open(browser, "/drafts", { world: { none: true }, run: async ({ page }) => {
    await expect(page.getByRole("heading", { name: "14 sources" })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole("heading", { name: "1 draft", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: START })).toHaveCount(0);
    await expect(page.getByTestId("breakdown-row")).toHaveCount(0);
  } });
});

test("following: the row, an answer by Yes and by words, Keep back and Show, Delete", async ({ browser }) => {
  test.setTimeout(180_000);
  await open(browser, "/drafts", { run: async ({ page, world }) => {
    const row = page.getByTestId("breakdown-row");
    await expect(row).toContainText("Claude Code · 214 details · 3 questions · 29 min ago", { timeout: 60_000 });
    await page.screenshot({ path: `${OUT}/re08-row.png` });
    await row.click();
    await expect(details(page)).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole("heading", { name: "4 questions" })).toBeVisible();
    const card = (text: string) => page.getByTestId("breakdown-question").filter({ hasText: text });
    const answers = () => world.calls.filter((c) => c.fn === "record_findings").flatMap((c) => (c.args._findings as { answers?: unknown[] }).answers ?? []);

    await card("Which date").getByRole("button", { name: "Yes" }).click();
    await expect(card("Which date")).toContainText("You said: Yes. The date of death");
    await card("Who is it for").getByLabel("Your answer").fill("Solicitors, at their desk");
    await card("Who is it for").getByRole("button", { name: "Save answer" }).click();
    await expect(card("Who is it for")).toContainText("You said: Solicitors, at their desk");
    expect(answers()).toEqual([{ question: "date", answer: "Yes. The date of death" }, { question: "who", answer: "Solicitors, at their desk" }]);

    const piece = page.getByTestId("breakdown-piece").filter({ hasText: "Estate letter agent" });
    await piece.getByRole("button", { name: "Keep back" }).click();
    await expect(piece).toContainText("Kept back. Readers see that part is private.");
    const why = "Kept back by the builder on OpenBuilds: estate-letter-agent";
    const home = (key: string) => world.state.details.find((d) => d.key === key)!.home;
    expect([home("agent"), home("agent-words")]).toEqual([{ how: "kept_back", in: null, why }, { how: "kept_back", in: null, why }]);
    await page.screenshot({ path: `${OUT}/re08-breakdown.png`, fullPage: true });
    await piece.getByRole("button", { name: "Show" }).click();
    await expect(piece.getByRole("button", { name: "Keep back" })).toBeVisible();
    expect(home("agent")).toEqual({ how: "carried", in: "estate-letter-agent", why: null });

    await page.getByRole("button", { name: "Carry on in another tool" }).click();
    await expect(page.getByTestId("breakdown-carry-on").getByTestId("request-text")).toContainText(BREAKDOWN_ID);
    await page.keyboard.press("Escape");
    await expect(page.getByText("This goes by itself on 18 March 2027")).toBeVisible();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("heading", { name: "1 draft", exact: true })).toBeVisible();
    await expect(page.getByTestId("breakdown-row")).toHaveCount(0);
  } });
});

test("an imported detail full of HTML is text", async ({ browser }) => {
  test.setTimeout(120_000);
  await open(browser, OPENED, { run: async ({ page }) => {
    await expect(details(page)).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId("breakdown-detail").filter({ hasText: HOSTILE })).toHaveCount(1);
    expect(await page.evaluate(() => (window as unknown as { __owned?: boolean }).__owned)).toBeUndefined();
  } });
});

test("someone else's breakdown is not there", async ({ browser }) => {
  test.setTimeout(120_000);
  await open(browser, OPENED, { run: async ({ page, world }) => {
    world.state.row = null;
    world.db.tables.set("breakdowns", []);
    await page.reload();
    await expect(page.getByText("This breakdown isn't here any more.")).toBeVisible({ timeout: 60_000 });
  } });
});

test("at 390 by keyboard: every control is reached and is 44 tall", async ({ browser }) => {
  test.setTimeout(120_000);
  await open(browser, OPENED, { width: 390, run: async ({ page, world }) => {
    await expect(details(page)).toBeVisible({ timeout: 60_000 });
    const small = await page.getByTestId("drafts-view").locator("a, button, input, textarea").evaluateAll((all) => all.filter((e) => e.getClientRects().length && e.tagName !== "TEXTAREA" && e.getBoundingClientRect().height < 43.5).map((e) => `${e.textContent} ${e.getBoundingClientRect().height}`));
    expect(small).toEqual([]);
    const reach = async (name: string) => {
      for (let i = 0; i < 80; i++) {
        await page.keyboard.press("Tab");
        const at = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent ?? "");
        if (at === name) return;
      }
      throw new Error(`Tab never reached ${name}`);
    };
    await reach("Yes");
    await page.keyboard.press("Enter");
    await expect(page.getByText("You said: Yes. The date of death")).toBeVisible();
    await reach("Keep back: Band rules table");
    await page.keyboard.press("Enter");
    await expect.poll(() => (world.state.details.find((d) => d.key === "table")!.home as { how: string }).how).toBe("kept_back");
    await reach("Delete");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
  } });
});

for (const theme of ["dusk", "exhibition"]) {
  test(`every width, ${theme}`, async ({ browser }) => {
    test.setTimeout(240_000);
    await Promise.all([1440, 1180, 900, 390].map(async (width) => {
      await open(browser, "/drafts", { width, theme, run: async ({ page }) => {
        await expect(page.getByTestId("breakdown-row")).toBeVisible({ timeout: 90_000 });
        await expect(page.getByRole("heading", { name: "14 sources" })).toBeVisible({ timeout: 30_000 });
        await page.waitForTimeout(500);
        expect(await sideways(page)).toBeLessThanOrEqual(0);
        await page.screenshot({ path: `${OUT}/re08-drafts-${theme}-${width}.png` });
        await page.getByTestId("breakdown-row").click();
        await expect(details(page)).toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(500);
        expect(await sideways(page)).toBeLessThanOrEqual(0);
        await page.screenshot({ path: `${OUT}/re08-opened-${theme}-${width}.png`, fullPage: true });
      } });
    }));
  });
}
