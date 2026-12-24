// TR-00 Part 3: the tile rule walk. One frame for each picture in design/reference/tile-rule/pictures/, named after it, taken on the
// real pages with the Map visualiser fixture under the rule (e2e/fixtures/map-visualiser/), as the pictures were drawn
// (design/reference/tile-rule/source/redraw.spec.ts.txt): dusk, 1440 by 900 at scale 1.5, a phone at 390 by 844 at scale 3. Then a
// contact sheet of each frame beside its picture. Frames go to test-results/tile-rule/, sheets to test-results/tile-rule/sheets/.
//
// It passes today: each frame is today's page. A picture whose page or window does not exist yet (a Command or Plan window, the
// composer's Added and moved states) has no frame, and its sheet says "Not taken yet". Each later prompt has its own step below,
// empty until that prompt fills it: it makes its frames match its pictures, and turns its step on.
//
//   01-today-session       /b2/cli-typed-config, Step 4        today: Session 3 as main draws it
//   02-step-with-pieces    /b2/cli-typed-config, Step 4        TR-01, TR-02, TR-06
//   03-commands-in-a-step  /b2/cli-typed-config, Step 5        TR-05
//   04-window-check        the Check's window (Step 6)         TR-08
//   05-window-command      the window of 5.4                   TR-05
//   06-window-plan         the window of 4.1                   TR-06
//   07-window-workflow     the window of 7.1                   TR-07
//   08-workflow-in-a-step  /b2/podcast-to-newsletter, Step 7   TR-07
//   09-panel-workflow      the same, the side panel            TR-04, TR-07
//   10-composer-added-step /compose/<cli>, Session 3           TR-10
//   11-composer-moved-piece the same, the moved comment        TR-04, TR-10
//   12-composer-add        the same, Add open                  TR-10
//   13-phone-step          the CLI build at 390, Step 5        TR-11
//   14-phone-check         the same, the Check                 TR-08, TR-11
import { expect, test, type Browser, type Page } from "@playwright/test";
import { existsSync, mkdirSync, readdirSync } from "node:fs";

import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { MAP_VISUALISER_BUILDS, MAP_VISUALISER_LEGACY, seedFor } from "../fixtures/map-visualiser";
import { missingSeed, MISSING_IDS } from "../fixtures/map-visualiser/missing";
import { servePictures } from "../fixtures/map-visualiser/storage";
import { draftSeed } from "../map-visualiser/composer";
import { contactSheet, PICTURES } from "./sheet";

const OUT = "test-results/tile-rule";
const SHEETS = `${OUT}/sheets`;

const { "cli-plain": cli, newsletter } = MAP_VISUALISER_BUILDS;
/** A step of a build by its title: the walk names steps as the pictures do, never by a number that the series changes. */
const idOf = (build: typeof cli, title: string): string => {
  const row = build.nodes.find((node) => node.title === title);
  if (!row) throw new Error(`no step "${title}" in ${build.build.slug}`);
  return row.id as string;
};
const STEP_4 = idOf(cli, "Write the schema from the audit");
const STEP_5 = idOf(cli, "Add the migration from v1 files");
const CHECK = idOf(cli, "Every v1 fixture loads");
/** 5.4: the test run that failed. Its two runs share a name, so it is found by how it ended. */
const COMMAND_54 = ((): string => {
  const row = cli.build && cli.nodes.find((node) => node.type === "command" && (node.payload as { end?: { code?: number } } | null)?.end?.code === 1);
  if (!row) throw new Error("no command that ended with exit code 1");
  return row.id as string;
})();
/** 4.1, the plan Step 4 came back with, and 5.1, its revision. */
const [PLAN, REVISION] = cli.nodes.filter((node) => node.type === "text").map((node) => node.id as string);
const SEND = idOf(newsletter, "Send the approved issue with its cover");
/** The workflow the newsletter's last step came back with. */
const WORKFLOW = newsletter.nodes.find((node) => (node.payload as { workflow?: unknown } | null)?.workflow)?.id as string;

/** The composer's fixture with the text and command node types live, as TR-05's and TR-06's migrations leave the registry. */
function liveSeed(): Record<string, unknown[]> {
  const seed = draftSeed("cli-plain") as Record<string, unknown[]>;
  const like = (seed.node_types as Record<string, unknown>[]).find((row) => row.key === "code");
  return { ...seed, node_types: [...seed.node_types, ...["text", "command"].map((key) => ({ ...like, key, label: key, category: "artefact", is_active: true }))] };
}

async function open(browser: Browser, seed: Record<string, unknown[]>, path: string, phone = false, theme = "dusk"): Promise<{ page: Page; errors: string[]; close: () => Promise<void> }> {
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 3 : 1.5, colorScheme: "dark", reducedMotion: "reduce", isMobile: phone, hasTouch: phone });
  const page = await ctx.newPage();
  await page.addInitScript((name) => window.localStorage.setItem("bg-theme", name), theme);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  await installFakeDb(page, seed);
  await servePictures(page);
  await signIn(page);
  await page.goto(path, { waitUntil: "load" });
  return { page, errors, close: () => ctx.close() };
}

/** Scrolls the piece with this id to `offset` pixels from the top of the view. */
async function bring(page: Page, id: string, offset: number) {
  const piece = page.locator(`[data-node-id="${id}"], #node-${id}`).first();
  await piece.waitFor({ timeout: 60_000 });
  await piece.scrollIntoViewIfNeeded();
  await page.evaluate(([selector, top]) => {
    const element = document.querySelector(selector as string);
    if (element) window.scrollBy(0, element.getBoundingClientRect().top - (top as number));
  }, [`[data-node-id="${id}"], #node-${id}`, offset] as const);
  await page.waitForTimeout(400);
}

const frame = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png` });

test.describe("the tile rule walk", () => {
  // The sheets read the frames the first test takes.
  test.describe.configure({ mode: "serial" });
  test.beforeAll(() => mkdirSync(SHEETS, { recursive: true }));

  test("today: the build page and the composer on the fixture under the rule", async ({ browser }) => {
    test.setTimeout(300_000);

    const page1 = await open(browser, seedFor("cli-plain"), `/b2/${cli.build.slug}#node-${STEP_4}`);
    await expect(page1.page.getByText("Write the schema from the audit").first()).toBeVisible({ timeout: 60_000 });
    await bring(page1.page, STEP_4, 150);
    await frame(page1.page, "01-today-session");
    await bring(page1.page, STEP_5, 90);
    await frame(page1.page, "03-commands-in-a-step");
    expect(page1.errors).toEqual([]);
    await page1.close();

    const page2 = await open(browser, seedFor("newsletter"), `/b2/${newsletter.build.slug}#node-${SEND}`);
    await expect(page2.page.getByText("Send the approved issue with its cover").first()).toBeVisible({ timeout: 60_000 });
    await bring(page2.page, SEND, 220);
    await frame(page2.page, "08-workflow-in-a-step");
    expect(page2.errors).toEqual([]);
    await page2.close();

    const page3 = await open(browser, draftSeed("cli-plain"), `/compose/${cli.build.id}`);
    await page3.page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
    await bring(page3.page, STEP_5, 250);
    await frame(page3.page, "10-composer-added-step");
    expect(page3.errors).toEqual([]);
    await page3.close();

    const page4 = await open(browser, seedFor("cli-plain"), `/b2/${cli.build.slug}#node-${STEP_5}`, true);
    await expect(page4.page.getByText("Add the migration from v1 files").first()).toBeVisible({ timeout: 60_000 });
    await bring(page4.page, STEP_5, 70);
    await frame(page4.page, "13-phone-step");
    await bring(page4.page, CHECK, 70);
    await frame(page4.page, "14-phone-check");
    expect(page4.errors).toEqual([]);
    await page4.close();
  });

  /* One step for each later prompt, empty until it runs. Each takes its frames above, or here, and removes its `fixme`. */
  test("TR-01: one card layout (02-step-with-pieces)", async ({ browser }) => {
    test.setTimeout(300_000);
    for (const phone of [false, true]) {
      const shown = await open(browser, seedFor("cli-plain"), `/b2/${cli.build.slug}#node-${STEP_4}`, phone);
      await expect(shown.page.getByText("Write the schema from the audit").first()).toBeVisible({ timeout: 60_000 });
      await bring(shown.page, STEP_4, phone ? 70 : 150);
      const card = shown.page.locator('[data-testid="step-card"]', { has: shown.page.getByRole("heading", { name: "Write the schema from the audit" }) }).first();
      // A one-line prompt says its text once: as its title, with no notepad box under it.
      await expect(card.getByTestId("key-text")).toHaveCount(0);
      await expect(card.getByText("Write the schema from the audit")).toHaveCount(1);
      await expect(card.getByTestId("prompt-eyebrow")).toHaveText("Prompt");
      // The session head counts steps and outputs apart, and says no "messages" line under it.
      await expect(shown.page.getByText(/^3 steps · \d+ outputs?$/).first()).toBeVisible();
      await expect(shown.page.getByTestId("session-detail-line").filter({ hasText: /messages/ })).toHaveCount(0);
      await frame(shown.page, phone ? "tr-01-step-390" : "02-step-with-pieces");
      expect(shown.errors).toEqual([]);
      await shown.close();
    }
  });
  test("TR-02: one home per piece, step and output counts (01, 02)", async ({ browser }) => {
    test.setTimeout(300_000);
    for (const phone of [false, true]) {
      const shown = await open(browser, seedFor("cli-plain"), `/b2/${cli.build.slug}#node-${STEP_4}`, phone);
      const { page } = shown;
      await expect(page.getByText("Write the schema from the audit").first()).toBeVisible({ timeout: 60_000 });
      await expect(page.getByText(/9 sessions · 17 steps/).first()).toBeVisible();
      // Step 4 holds its plan and its code, once each, by their numbers and kinds.
      const card = page.locator('[data-testid="step-card"]', { has: page.getByRole("heading", { name: "Write the schema from the audit" }) }).first();
      await expect(card.getByTestId("output-tile")).toHaveCount(2);
      await expect(card.getByRole("group", { name: /^4\.1 · Plan · Step 4: One typed schema/ })).toBeVisible();
      await expect(card.getByRole("group", { name: /^4\.2 · Code · Step 4: src\/config\/schema\.ts/ })).toBeVisible();
      await expect(page.getByTestId("output-tile").filter({ hasText: "src/config/schema.ts" })).toHaveCount(1);
      await expect(page.getByTestId("session-count").filter({ hasText: "3 steps · 7 outputs" }).or(page.getByText("3 steps · 7 outputs")).first()).toBeAttached();
      // A piece whose window is a later prompt's can be selected, and nothing breaks.
      const five = page.locator('[data-testid="step-card"]', { has: page.getByRole("heading", { name: "Add the migration from v1 files" }) }).first();
      await expect(five.getByTestId("output-tile")).toHaveCount(5);
      await five.getByRole("group", { name: /^5\.3 · Command · Step 5: npx tsc --noEmit/ }).click();
      await page.waitForTimeout(400);
      if (!phone) await bring(page, STEP_4, 150);
      if (!phone) await frame(page, "02-step-with-pieces");
      expect(shown.errors).toEqual([]);
      await shown.close();
    }

    // The composer draws the same pieces, and says the same count.
    const draft = await open(browser, draftSeed("cli-plain"), `/compose/${cli.build.id}`);
    await draft.page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
    await expect(draft.page.getByText(/17 steps/).first()).toBeVisible();
    await bring(draft.page, STEP_5, 250);
    await draft.page.getByRole("group", { name: /^5\.4 · Command · Step 5/ }).first().click();
    await draft.page.waitForTimeout(400);
    expect(draft.errors).toEqual([]);
    await draft.close();

    // A build stored before the rule: its made files say which step made them, so they are inside it too.
    const old = MAP_VISUALISER_LEGACY.cli;
    const legacy = await open(browser, seedFor("cli", "legacy"), `/b2/${old.build.slug}`);
    await expect(legacy.page.getByText(/9 sessions · 17 steps/).first()).toBeVisible({ timeout: 60_000 });
    expect(legacy.errors).toEqual([]);
    await legacy.close();
  });
  test("TR-03: pieces inside a step are full pieces (02, 03)", async ({ browser }) => {
    test.setTimeout(300_000);
    // 5.4's own address, opened cold: its session is open, it is selected, and Details beside the List shows it.
    const shown = await open(browser, seedFor("cli-plain"), `/b2/${cli.build.slug}#node-${COMMAND_54}`);
    const { page } = shown;
    const piece = page.locator(`[data-testid="output-tile"][data-skel-id="${COMMAND_54}"]`);
    await expect(piece).toBeVisible({ timeout: 60_000 });
    await expect(piece).toHaveAttribute("data-selected", "true");
    await expect(page.getByTestId("reader-details")).toContainText("5.4 · Command · Step 5");
    // A full card: its kind, its name, its last lines, its facts, one link and the seven-item menu.
    await expect(piece.getByTestId("output-eyebrow")).toHaveText("Command · Claude Code");
    await expect(piece.getByTestId("command-output-sample")).toContainText("1 failed | 5 passed (6)");
    await expect(piece).toContainText("Exit code 1 · 1.8 s · 31 lines");
    await piece.getByRole("button", { name: /options/ }).click();
    await expect(page.getByRole("menuitem", { name: "Open Step 5" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /Copy link/ })).toBeVisible();
    await page.keyboard.press("Escape");
    // Its own window, with the place it sits in.
    await piece.getByRole("button", { name: "Open command" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByTestId("part-eyebrow")).toHaveText("5.4 · Command · Step 5");
    await expect(dialog.getByTestId("command-output")).toContainText("keeps comments in a v1 YAML file");
    await page.keyboard.press("Escape");
    await bring(page, STEP_4, 150);
    await frame(page, "02-step-with-pieces");
    await bring(page, STEP_5, 90);
    await frame(page, "03-commands-in-a-step");
    expect(shown.errors).toEqual([]);
    await shown.close();

    // On a phone the same address opens the piece's window, and its foot goes back to the step.
    const small = await open(browser, seedFor("cli-plain"), `/b2/${cli.build.slug}#node-${COMMAND_54}`, true);
    await expect(small.page.getByRole("dialog").getByTestId("back-to-step")).toHaveText("Back to Step 5", { timeout: 60_000 });
    await frame(small.page, "tr-03-window-390");
    expect(small.errors).toEqual([]);
    await small.close();

    // The composer's Find reads what a command printed, and goes to the piece that holds it. Only 5.4 printed the cross: 5.5 is the run after the fix.
    const draft = await open(browser, draftSeed("cli-plain"), `/compose/${cli.build.id}`);
    await draft.page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
    await draft.page.getByRole("button", { name: "Find in build" }).first().click();
    await draft.page.getByPlaceholder("Find in build").fill("× keeps comments in a v1");
    await expect(draft.page.getByTestId("find-count")).toHaveText("1 of 1");
    await expect(draft.page.locator(`[data-testid="output-tile"][data-skel-id="${COMMAND_54}"]`)).toBeInViewport();
    expect(draft.errors).toEqual([]);
    await draft.close();
  });

  test("TR-04: links by id and version (02, 09-panel-workflow, 10)", async ({ browser }) => {
    test.setTimeout(300_000);
    const stepOf = (page: Page, name: string) => page.locator('[data-testid="step-card"]', { has: page.getByRole("heading", { name }) }).first();
    /** What a step takes in, as its row says it: "config-by-command.md 2.1". */
    const inputsOf = (page: Page, name: string) => stepOf(page, name).getByTestId("step-input").evaluateAll((all) => all.map((one) => [...one.querySelectorAll(":scope > span:not([aria-hidden])")].map((part) => part.textContent).join(" ")));

    for (const phone of [false, true]) {
      const shown = await open(browser, seedFor("cli-plain"), `/b2/${cli.build.slug}#node-${STEP_4}`, phone);
      const { page } = shown;
      await expect(page.getByText("Write the schema from the audit").first()).toBeVisible({ timeout: 60_000 });
      // Part 1: two inputs, each by the piece's own number. They come from two sessions, so each says which (LP-03).
      expect(await inputsOf(page, "Write the schema from the audit")).toEqual(["config-by-command.md 2.1 S1", "config-issues.md 3.1 S2"]);
      expect(await inputsOf(page, "Add the migration from v1 files")).toEqual(["src/config/schema.ts 4.2"]);
      // Part 2: the piece says which steps use it.
      const schema = page.getByTestId("output-tile").filter({ hasText: "src/config/schema.ts" });
      await expect(schema.locator("[data-used-in]")).toHaveText(/^Used in 5\b/);
      // Part 3: one row per piece, which opens the piece.
      const before = page.getByTestId("build-before-you-send");
      const row = before.getByRole("link", { name: /^Paste config-by-command\.md Before Step 4 2\.1$/ });
      await expect(row).toBeVisible();
      if (!phone) {
        await before.scrollIntoViewIfNeeded();
        await frame(page, "tr-04-before-you-send");
      }
      await row.click();
      const piece = page.getByTestId("output-tile").filter({ hasText: "config-by-command.md" }).first();
      // TR-03: below 1024 an address opens the piece's own window; from there up the piece is selected where it stands.
      if (phone) await expect(page.getByRole("dialog").getByTestId("back-to-step")).toHaveText("Back to Step 2");
      else {
        await expect(piece).toBeInViewport();
        await expect(piece).toHaveAttribute("data-selected", "true");
      }
      await frame(page, phone ? "tr-04-piece-390" : "tr-04-piece");
      expect(shown.errors).toEqual([]);
      await shown.close();
    }

    const letter = await open(browser, seedFor("newsletter"), `/b2/${newsletter.build.slug}`);
    await letter.page.getByTestId("build-before-you-send").scrollIntoViewIfNeeded({ timeout: 60_000 });
    await frame(letter.page, "09-panel-workflow");
    expect(letter.errors).toEqual([]);
    await letter.close();
  });

  test("TR-04: an input picked by hand, from any session (Part 1b)", async ({ browser }) => {
    test.setTimeout(300_000);
    const PHONE = 390;
    for (const [width, theme] of [1440, 1180, 900, PHONE].flatMap((size) => (["dusk", "exhibition"] as const).map((one) => [size, one] as const))) {
      const shown = await open(browser, draftSeed("cli-plain"), `/compose/${cli.build.id}`, width === PHONE, theme);
      const { page } = shown;
      if (width !== PHONE) await page.setViewportSize({ width, height: 900 });
      await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
      const step = page.locator(`[data-node-id="${STEP_5}"]`).first();
      // A phone opens with every session but the first folded.
      if (width === PHONE) await page.getByRole("button", { name: "Expand Session 3" }).click();
      await step.scrollIntoViewIfNeeded();
      await step.getByRole("button", { name: /options/i }).first().click();
      await page.getByRole("menuitem", { name: /^Edit/ }).first().click();
      const window = page.getByRole("dialog").first();
      await window.getByRole("button", { name: "Add an input" }).click();
      const list = page.getByRole("listbox");
      // Each session is a group, in order; the pieces of the sessions before this step are in it by their numbers.
      await expect(list.getByRole("group").first()).toBeVisible();
      await expect(list.getByRole("group", { name: /^Session 1/ })).toBeVisible();
      await page.getByRole("combobox", { name: "Find a piece or branch" }).or(page.getByRole("searchbox", { name: "Find a piece or branch" })).or(page.getByRole("textbox", { name: "Find a piece or branch" })).fill("audit");
      await expect(list.getByRole("option", { name: /config-audit\.md/ })).toBeVisible();
      await frame(page, `tr-04-picker-${theme}-${width}`);
      await list.getByRole("option", { name: /config-audit\.md/ }).click();
      await expect(window.getByText("config-audit.md").first()).toBeVisible();
      expect(shown.errors).toEqual([]);
      await shown.close();
    }
  });

  test("TR-04: a step added before Step 5 renumbers every link and moves none (10)", async ({ browser }) => {
    test.setTimeout(300_000);
    const draft = await open(browser, draftSeed("cli-plain"), `/compose/${cli.build.id}`);
    const { page } = draft;
    await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
    /** Every link on the List by the ids at its ends, with the numbers it is read by. */
    const links = () =>
      page.evaluate(() => {
        const numbers = (text: string | null | undefined) => text ?? "";
        const out: Record<string, string> = {};
        for (const one of document.querySelectorAll('[data-testid="step-input"]')) out[`${one.closest("[data-edge-step]")?.getAttribute("data-edge-step")} takes ${one.getAttribute("data-edge-tab")}`] = numbers(one.textContent?.replace(/\s+/g, " "));
        for (const one of document.querySelectorAll("[data-used-in]")) out[`used ${one.getAttribute("data-edge-tab")}`] = numbers(one.textContent);
        return out;
      });
    await bring(page, STEP_5, 250);
    const was = await links();
    expect(Object.keys(was).length).toBeGreaterThan(20);
    // A prompt typed at the end of Session 2 is the new Step 4, so Step 5 is Step 6.
    await page.getByRole("button", { name: "Add step" }).nth(1).click();
    await page.getByRole("menu", { name: "Add step" }).getByRole("menuitem", { name: /^Prompt/ }).first().click();
    const box = page.getByPlaceholder("Add a prompt to this session").first();
    await box.fill("Read the v1 fixtures before migrating");
    await box.press("Enter");
    await expect(page.locator(`[data-node-id="${STEP_5}"]`).first()).toHaveAttribute("aria-label", /^Step 6:/);
    const now = await links();
    /** 4 and up are one more: "5.4" is "6.4"; the pieces before the new step keep their numbers, and every session after them keeps its own ("6.4 S3"). */
    const shifted = (line: string, used: boolean) => (used ? line.replace(/\d+/g, (n) => String(Number(n) >= 4 ? Number(n) + 1 : Number(n))) : line.replace(/(\d+)\.(\d+)(?=(?: S\d+)?$)/, (_, n: string, k: string) => `${Number(n) >= 4 ? Number(n) + 1 : n}.${k}`));
    expect(Object.keys(now).sort()).toEqual(Object.keys(was).sort());
    for (const [key, line] of Object.entries(was)) expect(now[key], key).toBe(shifted(line, key.startsWith("used ")));
    await bring(page, STEP_5, 420);
    await frame(page, "10-composer-added-step");
    expect(draft.errors).toEqual([]);
    await draft.close();
  });
  test("TR-05: Command (03-commands-in-a-step, 05-window-command)", async ({ browser }) => {
    test.setTimeout(300_000);
    for (const phone of [false, true]) {
      const shown = await open(browser, seedFor("cli-plain"), `/b2/${cli.build.slug}#node-${STEP_5}`, phone);
      const { page } = shown;
      // Three commands in a row, in the order the session recorded, under one fold that starts open.
      const run = page.getByTestId("commands-run");
      const toggle = run.getByTestId("commands-toggle");
      await expect(toggle).toHaveText("3 commands", { timeout: 60_000 });
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      const labels = [/^5\.3 · Command · Step 5: npx tsc --noEmit$/, /^5\.4 · Command · Step 5: npx vitest run/, /^5\.5 · Command · Step 5: npx vitest run/];
      const tiles = run.getByTestId("output-tile");
      await expect(tiles).toHaveCount(3);
      for (const [at, label] of labels.entries()) await expect(tiles.nth(at)).toHaveAttribute("aria-label", label);
      await expect(tiles.nth(0)).toContainText("Exit code 0 · 3.2 s");
      await expect(tiles.nth(1)).toContainText("Exit code 1 · 1.8 s · 31 lines");
      await expect(tiles.nth(1).getByTestId("command-output-sample")).toHaveText(/× keeps comments in a v1 YAML file\s+Tests\s+1 failed \| 5 passed \(6\)/);
      await expect(tiles.nth(2)).toContainText("Exit code 0 · 1.7 s · 29 lines");
      await expect(tiles.nth(2).getByTestId("command-output-sample")).toHaveCount(0);
      await bring(page, STEP_5, phone ? 70 : 90);
      if (phone) await run.scrollIntoViewIfNeeded();
      await frame(page, phone ? "tr-05-commands-390" : "03-commands-in-a-step");
      // Folding hides the tiles and changes no number.
      await toggle.click();
      await expect(tiles).toHaveCount(0);
      await frame(page, phone ? "tr-05-folded-390" : "tr-05-folded");
      await toggle.click();
      await expect(tiles.nth(2)).toHaveAttribute("aria-label", labels[2]);

      // The window of 5.4.
      if (phone) await tiles.nth(1).click();
      else await tiles.nth(1).getByRole("button", { name: "Open command" }).click();
      const dialog = page.getByRole("dialog").first();
      await expect(dialog.getByTestId("command-place")).toHaveText("Run in the project root. Second of 3 commands in Step 5, in the order the session recorded.");
      await expect(dialog.getByTestId("command-input")).toContainText("src/config/migrate.ts");
      await expect(dialog.getByTestId("command-folded")).toHaveText("15 lines folded here · Show all reveals them");
      await expect(dialog.getByTestId("command-listed-in")).toHaveText("Step 6 · Check");
      if (!phone) await page.setViewportSize({ width: 1440, height: 1900 });
      await page.waitForTimeout(300);
      await frame(page, phone ? "tr-05-window-390" : "05-window-command");
      await dialog.getByRole("button", { name: "Show all" }).click();
      await expect(dialog.getByTestId("command-output")).toContainText("migrate.test.ts:58:22");
      await expect(dialog.getByTestId("command-folded")).toHaveCount(0);
      // The check it is listed in, and back out.
      await dialog.getByTestId("command-listed-open").click();
      await expect(page.getByRole("dialog").first()).toContainText("Every v1 fixture loads");
      expect(shown.errors).toEqual([]);
      await shown.close();
    }
  });
  test("TR-06: Text and Plan (02-step-with-pieces, 06-window-plan)", async ({ browser }) => {
    test.setTimeout(300_000);
    for (const phone of [false, true]) {
      const shown = await open(browser, seedFor("cli-plain"), `/b2/${cli.build.slug}#node-${STEP_4}`, phone);
      const { page } = shown;
      const plan = page.locator(`[data-testid="output-tile"][data-skel-id="${PLAN}"]`);
      await expect(plan.getByTestId("output-eyebrow")).toHaveText("Plan · Proposed approach", { timeout: 60_000 });
      await expect(plan.getByTestId("plan-sample").locator("li")).toHaveText(["1Write the schema from config-by-command.md", "2Add a migration for v1 files"]);
      await expect(plan.getByTestId("tile-footer-facts")).toHaveText("4 items · revised in 5.1");
      const revision = page.locator(`[data-testid="output-tile"][data-skel-id="${REVISION}"]`);
      await expect(revision.getByTestId("output-eyebrow")).toHaveText("Plan · Revision of 4.1");
      await expect(revision.getByTestId("tile-footer-facts")).toHaveText("1 item changed");
      await bring(page, STEP_4, phone ? 70 : 165);
      await frame(page, phone ? "tr-06-plan-390" : "02-step-with-pieces");

      if (phone) await plan.click();
      else await plan.getByRole("button", { name: "Open plan" }).click();
      const dialog = page.getByRole("dialog").first();
      await expect(dialog.getByTestId("plan-items").locator("li")).toHaveCount(4);
      await expect(dialog.getByTestId("plan-states-source")).toHaveText("Claude Code's to-do list at the end of Session 3. Not checked by OpenBuilds.");
      await expect(dialog.getByTestId("text-source")).toContainText("From the session log, 4 Nov");
      if (!phone) await page.setViewportSize({ width: 1440, height: 1900 });
      await page.waitForTimeout(300);
      await frame(page, phone ? "tr-06-window-390" : "06-window-plan");
      // The revision, and back to the plan it revises.
      await dialog.getByTestId("plan-revision").click();
      await expect(page.getByRole("dialog").first().getByTestId("plan-revision")).toContainText("Step 4 · the earlier plan; this one changes item 2");
      expect(shown.errors).toEqual([]);
      await shown.close();
    }
    // The composer: a word of an item is changed, and its recorded state stays.
    const draft = await open(browser, draftSeed("cli-plain"), `/compose/${cli.build.id}`);
    await draft.page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
    await bring(draft.page, STEP_4, 150);
    await draft.page.locator(`[data-testid="output-tile"][data-skel-id="${PLAN}"]`).getByRole("button", { name: "Open plan" }).click();
    await draft.page.getByTestId("part-window").getByTestId("window-edit").click();
    const edit = draft.page.getByTestId("edit-text-dialog");
    await expect(edit.getByTestId("text-items")).toContainText("completed, as recorded");
    await frame(draft.page, "tr-06-edit");
    await edit.getByLabel("Item 1", { exact: true }).fill("Write one schema");
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(edit).toHaveCount(0);
    await expect(draft.page.locator(`[data-testid="output-tile"][data-skel-id="${PLAN}"]`).getByTestId("plan-sample")).toContainText("1Write one schema");
    await expect(draft.page.locator(`[data-testid="output-tile"][data-skel-id="${REVISION}"]`).getByTestId("tile-footer-facts")).toHaveText("2 items changed");
    expect(draft.errors).toEqual([]);
    await draft.close();
  });
  test("TR-07: Workflow (07-window-workflow, 08-workflow-in-a-step, 09-panel-workflow)", async ({ browser }) => {
    test.setTimeout(300_000);
    for (const phone of [false, true]) {
      const shown = await open(browser, seedFor("newsletter"), `/b2/${newsletter.build.slug}#node-${SEND}`, phone);
      const { page } = shown;
      const tile = page.locator(`[data-testid="output-tile"][data-skel-id="${WORKFLOW}"]`);
      await expect(tile.getByTestId("output-eyebrow")).toHaveText("Workflow · n8n · 5 nodes", { timeout: 60_000 });
      await expect(tile.getByTestId("workflow-sample").locator("li")).toHaveText(["1Every Monday 07:00Schedule Trigger", "2Get the approved pageNotion", "3Approved?Filter", "2 more nodes"]);
      await expect(tile.getByTestId("tile-footer-facts")).toHaveText("Connect Notion and Mailchimp");
      await bring(page, SEND, phone ? 70 : 220);
      await frame(page, phone ? "tr-07-tile-390" : "08-workflow-in-a-step");

      if (phone) await tile.click();
      else await tile.getByRole("button", { name: "Open workflow" }).click();
      const dialog = page.getByRole("dialog").first();
      await expect(dialog.getByTestId("workflow-nodes").locator("li").nth(2)).toContainText("Filter · if false, stops");
      await expect(dialog.getByTestId("workflow-facts")).toContainText("1 auth header removed");
      await expect(dialog.getByTestId("workflow-file")).toHaveText("send-the-issue.json · 14 KB");
      if (!phone) await page.setViewportSize({ width: 1440, height: 1700 });
      await page.waitForTimeout(300);
      await frame(page, phone ? "tr-07-window-390" : "07-window-workflow");
      // The graph has the file's four edges; a row under To use it goes back to its node in the list.
      await dialog.getByRole("radio", { name: "Graph" }).click();
      await expect(dialog.getByTestId("workflow-edge")).toHaveCount(4);
      await page.waitForTimeout(200);
      await frame(page, phone ? "tr-07-graph-390" : "tr-07-graph");
      await dialog.getByRole("button", { name: /^Database ID\. .*Show node 2/ }).click();
      await expect(dialog.getByTestId("workflow-nodes").locator("li").nth(1)).toBeFocused();
      const [file] = await Promise.all([page.waitForEvent("download"), dialog.getByTestId("workflow-download").click()]);
      expect(file.suggestedFilename()).toBe("send-the-issue.json");
      await dialog.getByRole("button", { name: "Close" }).click();

      if (!phone) {
        // The panel: beside the tools, before the files, going to the piece.
        await page.setViewportSize({ width: 1440, height: 900 });
        const kind = page.getByTestId("need-kind").filter({ hasText: "1 workflow" });
        await expect(kind).toContainText("Workflow · 9.1");
        await expect(kind.getByTestId("need-to-use")).toHaveText("To use it Connect Notion and Mailchimp, then replace the database and audience IDs.");
        await expect(kind.getByRole("link")).toHaveAttribute("href", new RegExp(`#node-${WORKFLOW}$`));
        await kind.scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
        await frame(page, "09-panel-workflow");
      }
      expect(shown.errors).toEqual([]);
      await shown.close();
    }
    // The composer: a row is added by hand, and it is the builder's.
    const draft = await open(browser, draftSeed("newsletter"), `/compose/${newsletter.build.id}`);
    await draft.page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
    await bring(draft.page, SEND, 150);
    await draft.page.locator(`[data-testid="output-tile"][data-skel-id="${WORKFLOW}"]`).getByRole("button", { name: "Open workflow" }).click();
    await draft.page.getByTestId("part-window").getByTestId("window-edit").click();
    const edit = draft.page.getByTestId("edit-file-dialog");
    await edit.getByRole("button", { name: "Add a row" }).click();
    await edit.getByLabel("What row 5 is about").fill("A verified sender address");
    await frame(draft.page, "tr-07-edit");
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(edit).toHaveCount(0);
    await draft.page.locator(`[data-testid="output-tile"][data-skel-id="${WORKFLOW}"]`).getByRole("button", { name: "Open workflow" }).click();
    const rows = draft.page.getByTestId("part-window").getByTestId("to-use-row");
    await expect(rows).toHaveCount(5);
    await expect(rows.nth(4)).toContainText("You said");
    await expect(rows.nth(0)).toContainText("From the file");
    expect(draft.errors).toEqual([]);
    await draft.close();
  });
  test("TR-08: a Check and its commands (04-window-check, 14-phone-check)", async ({ browser }) => {
    test.setTimeout(300_000);
    for (const phone of [false, true]) {
      const shown = await open(browser, seedFor("cli-plain"), `/b2/${cli.build.slug}#node-${CHECK}`, phone);
      const { page } = shown;
      const card = page.locator('[data-testid="step-card"][data-kind="check"]', { hasText: "Every v1 fixture loads" }).first();
      await expect(card.getByTestId("tile-footer-facts")).toHaveText("Tried with 5.4 and 5.5", { timeout: 60_000 });
      await bring(page, CHECK, phone ? 70 : 220);
      await frame(page, phone ? "14-phone-check" : "tr-08-tile");

      if (phone) {
        await card.focus();
        await card.press("Enter");
      } else await card.getByRole("button", { name: "Open check" }).click();
      const dialog = page.getByRole("dialog").first();
      const tried = dialog.getByTestId("tried-row");
      await expect(tried).toHaveText([/^5\.4npx vitest run test\/migrate\.test\.tsExit code 1 · before the fix$/, /^5\.5npx vitest run test\/migrate\.test\.tsExit code 0 · after the fix$/]);
      await expect(dialog.getByTestId("tried-linked")).toHaveText("Linked by the builder. Each command shows this Check under Listed in.");
      await expect(dialog).not.toContainText(/passed|proves/i);
      if (!phone) await page.setViewportSize({ width: 1440, height: 1300 });
      await page.waitForTimeout(300);
      await frame(page, phone ? "tr-08-viewer-390" : "tr-08-viewer");
      // To a command, which says the same from its side, and back to the Check.
      await tried.nth(0).click();
      const back = page.getByTestId("part-window");
      await expect(back.getByTestId("command-listed-in")).toHaveText("Step 6 · Check");
      await back.getByTestId("command-listed-open").click();
      await expect(back).toHaveCount(0);
      await expect(tried).toHaveCount(2);
      expect(shown.errors).toEqual([]);
      await shown.close();
    }
    // The composer: a command is linked from the Check, another Check from the command, and a deleted command is said.
    const draft = await open(browser, draftSeed("cli-plain"), `/compose/${cli.build.id}`);
    const { page } = draft;
    await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
    await bring(page, CHECK, 220);
    const card = page.locator('[data-testid="step-card"][data-kind="check"]', { hasText: "Every v1 fixture loads" }).first();
    await card.getByRole("button", { name: "Open check" }).click();
    const edit = page.getByRole("dialog").first();
    await expect(edit.getByTestId("tried-row")).toHaveCount(2);
    await edit.getByRole("button", { name: "Add a command" }).click();
    await page.getByTestId("input-picker").waitFor();
    await frame(page, "tr-08-picker");
    await page.getByRole("combobox", { name: "Find a command" }).press("Enter");
    await expect(edit.getByTestId("tried-row")).toHaveCount(3);
    await edit.getByLabel("Note on 5.3").fill("types only");
    await frame(page, "tr-08-edit");
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(card.getByTestId("tile-footer-facts")).toHaveText("Tried with 5.4, 5.5 and 5.3");
    const command = page.locator(`[data-testid="output-tile"][data-skel-id="${COMMAND_54}"]`);
    await command.getByRole("button", { name: "Open command" }).click();
    const win = page.getByTestId("part-window");
    await win.getByRole("button", { name: "Add to a Check" }).click();
    await page.getByRole("combobox", { name: "Find a Check" }).press("Enter");
    await expect(win.getByTestId("command-listed-in")).toHaveCount(2);
    await frame(page, "tr-08-listed-in");
    // The Check's own window, from the command: the builder adds and removes there too.
    await win.getByTestId("command-listed-open").first().click();
    await expect(win.getByTestId("tried-row")).toHaveCount(3);
    await expect(win.getByRole("button", { name: "Remove 5.3 from this Check" })).toBeVisible();
    await win.getByRole("button", { name: "Remove 5.3 from this Check" }).click();
    await expect(win.getByTestId("tried-row")).toHaveCount(2);
    await frame(page, "04-window-check");
    await win.getByRole("button", { name: "Close" }).click();
    await command.getByRole("button", { name: /options/i }).first().click();
    await page.getByRole("menuitem", { name: /^(Delete|Remove)/ }).click();
    await expect(command).toHaveCount(0);
    await card.getByRole("button", { name: "Open check" }).click();
    await expect(page.getByRole("dialog").first().getByTestId("tried-removed")).toHaveText("A command linked here was deleted from the build.");
    await frame(page, "tr-08-deleted");
    expect(draft.errors).toEqual([]);
    await draft.close();
  });
  test("TR-09: what is missing and where it came from", async ({ browser }) => {
    test.setTimeout(300_000);
    for (const phone of [false, true]) {
      // The command its source cut at 200 lines: Show all shows the 200, and the row still says what is not here.
      const shown = await open(browser, missingSeed(), `/b2/${cli.build.slug}#node-${MISSING_IDS.command}`, phone);
      const { page } = shown;
      const command = page.locator(`[data-testid="output-tile"][data-skel-id="${MISSING_IDS.command}"]`);
      await command.waitFor({ timeout: 60_000 });
      const win = page.getByTestId("part-window");
      if (!(await win.isVisible())) await command.getByRole("button", { name: "Open command" }).click();
      await expect(win.getByTestId("missing-cut")).toHaveText("440 lines");
      await win.getByTestId("command-missing").scrollIntoViewIfNeeded();
      await frame(page, phone ? "tr-09-cut-390" : "tr-09-cut");
      await win.getByRole("button", { name: /^Show all/ }).click();
      await expect(win).toContainText("case-200.yaml loads");
      await expect(win.getByTestId("missing-folded")).toContainText("200 of 640 lines were kept.");
      await expect(win.getByTestId("missing-cut")).toHaveText("440 lines");
      expect(shown.errors).toEqual([]);
      await shown.close();
    }
    // The composer: the piece with no recorded step moves into Step 4, its id unchanged, and Undo puts it back.
    const draft = await open(browser, missingSeed("draft"), `/compose/${cli.build.id}`);
    const { page } = draft;
    await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
    const section = page.getByTestId("maker-unknown");
    const loose = page.locator(`[data-testid="output-tile"][data-skel-id="${MISSING_IDS.unplaced}"]`);
    await bring(page, STEP_5, 200);
    await section.scrollIntoViewIfNeeded();
    await expect(section.getByRole("heading", { name: "Producing step not recorded" })).toBeVisible();
    await expect(section.locator(`[data-skel-id="${MISSING_IDS.unplaced}"]`)).toHaveCount(1);
    await frame(page, "tr-09-unplaced");
    await section.getByRole("combobox").selectOption({ label: "Step 4 · Write the schema from the audit" });
    await section.getByRole("button", { name: "Move into Step 4" }).press("Enter");
    await expect(section).toHaveCount(0);
    await expect(loose).toHaveCount(1);
    await expect(loose).toContainText("4.3");
    await loose.scrollIntoViewIfNeeded();
    await frame(page, "tr-09-moved");
    await page.getByTestId("title-undo").click();
    await expect(section).toHaveCount(1);
    await expect(loose).toHaveCount(1);
    expect(draft.errors).toEqual([]);
    await draft.close();
  });
  test("TR-10: Add steps or pieces, Who ran it, and the order inside a step (11, 12)", async ({ browser }) => {
    test.setTimeout(300_000);
    const draft = await open(browser, liveSeed(), `/compose/${cli.build.id}`);
    const { page } = draft;
    await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
    const piece = (id: string) => page.locator(`[data-testid="output-tile"][data-skel-id="${id}"]`);
    const numbered = (n: string) => page.locator(`[data-testid="output-tile"][aria-label^="${n} "]`);
    const add = async () => {
      await page.getByRole("button", { name: "Add step" }).nth(2).click();
      return page.getByRole("menu", { name: "Add step" });
    };

    // Add, with the failed test run selected: Steps, and what goes inside its step.
    await bring(page, COMMAND_54, 300);
    await piece(COMMAND_54).click();
    let menu = await add();
    await expect(menu.getByRole("group", { name: "Steps" }).getByRole("menuitem")).toHaveCount(5);
    await expect(menu.getByRole("group", { name: "Inside Step 5" }).getByRole("menuitem")).toHaveCount(7);
    await expect(menu.getByRole("searchbox", { name: "Find a step or piece" })).toBeVisible();
    await frame(page, "tr-10-menu");

    // The command Claude Code ran: the next piece of Step 5, with its output and its exit code.
    const next = `5.${(await page.locator(`[data-node-id="${STEP_5}"]`).first().getByTestId("output-tile").count()) + 1}`;
    await menu.getByRole("menuitem", { name: /^Command/ }).click();
    const dialog = page.getByTestId("add-command-dialog");
    await expect(dialog).toContainText(`Goes inside Step 5 as ${next}`);
    await frame(page, "12-composer-add");
    await dialog.getByRole("textbox", { name: "Command", exact: true }).fill("npx eslint src");
    await dialog.getByRole("textbox", { name: "Output", exact: true }).fill("2 problems");
    await dialog.getByText("It returned an exit code").click();
    await dialog.getByRole("spinbutton", { name: "Exit code" }).fill("1");
    await dialog.getByRole("button", { name: "Add to Step 5" }).click();
    await expect(numbered(next)).toContainText("npx eslint src");
    await expect(numbered(next)).toContainText("Exit code 1");

    // The same by hand: a manual step after Step 5, so the Check is Step 7 and no link moves.
    await piece(COMMAND_54).click();
    menu = await add();
    await menu.getByRole("menuitem", { name: /^Command/ }).click();
    await dialog.getByText("I ran it by hand").click();
    await dialog.getByRole("textbox", { name: "Command", exact: true }).fill("npm publish");
    await dialog.getByRole("button", { name: "Add after Step 5" }).click();
    await expect(page.locator(`[data-node-id="${CHECK}"]`).first()).toHaveAttribute("aria-label", /^Step 7:/);
    await expect(page.getByTestId("added-mark")).toHaveCount(1);

    // A text ticked as a plan.
    await piece(COMMAND_54).click();
    menu = await add();
    await menu.getByRole("menuitem", { name: /^Text/ }).click();
    const text = page.getByRole("dialog");
    await text.getByRole("textbox", { name: "Text", exact: true }).fill("1. Read the keys\n2. Move them");
    await text.getByText("This is a plan").click();
    await text.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.locator('[data-testid="output-tile"][data-kind="text"]').filter({ hasText: "Read the keys" })).toContainText("Plan");

    // 5.4 above 5.3 from its menu: it is 5.3, Details says it was 5.4, and its window says who set the order.
    await piece(COMMAND_54).getByRole("button", { name: "5.4 options" }).click();
    await page.getByRole("menuitem", { name: /^Move up/ }).click();
    await expect(piece(COMMAND_54)).toHaveAttribute("aria-label", /^5\.3 /);
    await piece(COMMAND_54).click();
    await expect(page.getByTestId("details-line").first()).toHaveText("Command 5.3 · was 5.4");
    await frame(page, "tr-10-moved");
    await piece(COMMAND_54).getByRole("button", { name: "Open command" }).click();
    await expect(page.getByTestId("command-place")).toContainText("Order set by the builder.");
    await page.getByTestId("part-window").getByRole("button", { name: "Close" }).click();

    // By the keys, from its grip: back to 5.4.
    const grip = piece(COMMAND_54).getByTestId("piece-grip");
    await grip.focus();
    await grip.press("Space");
    await page.waitForTimeout(200);
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(200);
    await page.keyboard.press("Space");
    await expect(piece(COMMAND_54)).toHaveAttribute("aria-label", /^5\.4 /);

    // A prompt before Step 5: everything after it is one more, and the piece says the number it had (11).
    await page.getByRole("button", { name: "Add step" }).nth(1).click();
    await page.getByRole("menu", { name: "Add step" }).getByRole("menuitem", { name: /^Prompt/ }).first().click();
    const box = page.getByPlaceholder("Add a prompt to this session").first();
    await box.fill("Read the v1 fixtures before migrating");
    await box.press("Enter");
    await expect(piece(COMMAND_54)).toHaveAttribute("aria-label", /^6\.4 /);
    await piece(COMMAND_54).click();
    await expect(page.getByTestId("details-line").first()).toHaveText("Command 6.4 · was 5.4");
    await bring(page, STEP_5, 270);
    await frame(page, "11-composer-moved-piece");
    expect(draft.errors).toEqual([]);
    await draft.close();
  });

  test("TR-10: until their types are live, Text and Command are not offered", async ({ browser }) => {
    test.setTimeout(120_000);
    const draft = await open(browser, draftSeed("cli-plain"), `/compose/${cli.build.id}`);
    const { page } = draft;
    await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
    await page.getByRole("button", { name: "Add step" }).nth(2).click();
    const menu = page.getByRole("menu", { name: "Add step" });
    await expect(menu.getByRole("menuitem", { name: /^File/ })).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: /^(Text|Command)/ })).toHaveCount(0);
    await draft.close();
  });
  test("TR-11: a phone reads a step, its pieces and their windows (13-phone-step, 14-phone-check)", async ({ browser }) => {
    test.setTimeout(300_000);
    const shown = await open(browser, seedFor("cli-plain"), `/b2/${cli.build.slug}`, true);
    const { page } = shown;

    // Contents: every session and its steps. A step in a folded session opens it and comes into view.
    const contents = page.getByTestId("session-list").first();
    await contents.waitFor({ timeout: 60_000 });
    await expect(page.locator(`#step-${STEP_5}`)).toHaveCount(0);
    await contents.tap();
    await expect(page.getByTestId("contents-step").filter({ hasText: "Add the migration from v1 files" })).toBeVisible();
    await frame(page, "tr-11-contents");
    await page.getByTestId("contents-step").filter({ hasText: "Add the migration from v1 files" }).tap();
    await expect(page.locator(`#step-${STEP_5}`)).toBeInViewport();

    // Everything open: the page never scrolls sideways, a well scrolls inside its own box, and every piece's menu is on it, 44 across.
    await page.getByTestId("expand-all").tap();
    await expect(page.locator(`#step-${CHECK}`)).toBeVisible();
    const seen = await page.evaluate(() => {
      const tiles = [...document.querySelectorAll<HTMLElement>('[data-testid="output-tile"][data-kind]')];
      return {
        across: document.documentElement.scrollWidth - window.innerWidth,
        tiles: tiles.length,
        noMenu: tiles.filter((tile) => {
          const button = [...tile.querySelectorAll<HTMLElement>("button")].find((one) => / options$/.test(one.getAttribute("aria-label") ?? ""));
          const box = button?.getBoundingClientRect();
          return !button || !box || box.width < 44 || box.height < 44 || getComputedStyle(button).opacity === "0" || getComputedStyle(button).visibility === "hidden";
        }).length,
        outside: [...document.querySelectorAll<HTMLElement>("pre")].filter((well) => well.getBoundingClientRect().right > window.innerWidth).length,
      };
    });
    expect(seen.tiles).toBeGreaterThan(5);
    expect(seen).toMatchObject({ across: 0, noMenu: 0, outside: 0 });

    // A piece opens as the sheet, and Next goes through the pieces of its step.
    await page.locator(`#step-${COMMAND_54}`).tap({ position: { x: 120, y: 20 } });
    const sheet = page.getByTestId("part-window");
    await expect(sheet.getByTestId("part-eyebrow")).toContainText("5.4");
    await page.waitForTimeout(400);
    await frame(page, "tr-11-sheet");
    await sheet.getByTestId("part-next").tap();
    await expect(sheet.getByTestId("part-eyebrow")).toContainText("5.5");
    await sheet.getByTestId("part-back").tap();
    await expect(sheet.getByTestId("part-eyebrow")).toContainText("5.4");
    await sheet.getByRole("button", { name: "Close" }).tap();
    await expect(sheet).toHaveCount(0);
    expect(shown.errors).toEqual([]);
    await shown.close();

    // A workflow's window opens on its list of nodes.
    const other = await open(browser, seedFor("newsletter"), `/b2/${newsletter.build.slug}#node-${SEND}`, true);
    const tile = other.page.locator(`#step-${WORKFLOW}`);
    await expect(tile.getByTestId("workflow-sample")).toBeVisible({ timeout: 60_000 });
    await tile.tap({ position: { x: 120, y: 20 } });
    await expect(other.page.getByTestId("workflow-nodes")).toBeVisible();
    await other.page.waitForTimeout(400);
    await frame(other.page, "tr-11-workflow");
    expect(await other.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
    expect(other.errors).toEqual([]);
    await other.close();
  });

  test("TR-11: an address opens the part and session it is in, at every width", async ({ browser }) => {
    test.setTimeout(300_000);
    for (const width of [1440, 1180, 900]) {
      const shown = await open(browser, seedFor("cli-plain"), `/b2/${cli.build.slug}#node-${COMMAND_54}`);
      await shown.page.setViewportSize({ width, height: 900 });
      await expect(shown.page.locator(`#step-${COMMAND_54}`)).toBeInViewport({ timeout: 60_000 });
      await expect(shown.page.getByTestId("contents")).toBeVisible();
      expect(await shown.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
      await shown.page.getByTestId("contents").scrollIntoViewIfNeeded();
      await frame(shown.page, `tr-11-contents-${width}`);
      expect(shown.errors).toEqual([]);
      await shown.close();
    }
  });
  test("TR-12: both builds say the tile rule's words, and none it dropped", async ({ browser }) => {
    test.setTimeout(300_000);
    for (const [name, build] of [["cli-plain", cli], ["newsletter", newsletter]] as const) {
      const shown = await open(browser, seedFor(name), `/b2/${build.build.slug}`);
      const { page } = shown;
      await page.getByTestId("expand-all").click({ timeout: 60_000 });
      await expect(page.getByTestId("output-tile").first()).toBeVisible();
      const seen = await page.evaluate(() => {
        const steps = [...document.querySelectorAll<HTMLElement>('[data-testid="step-card"]')];
        /** A step's own words: what a command printed, a prompt or a file says is the builder's, or a harness's, and is left out. */
        const own = steps.map((step) => {
          const copy = step.cloneNode(true) as HTMLElement;
          for (const quoted of copy.querySelectorAll('pre, [data-testid="key-text"], [data-testid="command-output-sample"], [data-testid="text-sample"], [data-output-title], h2, h3')) quoted.remove();
          return copy.textContent ?? "";
        });
        return {
          words: own.join("\n"),
          eyebrows: [...document.querySelectorAll('[data-testid="output-eyebrow"]')].map((one) => one.textContent ?? ""),
          ids: [...document.querySelectorAll('[data-testid="output-tile"]')].map((one) => one.getAttribute("data-skel-id")),
        };
      });
      expect(seen.words).not.toMatch(/Made by Step|Paste what step|\bProves\b|\bverified\b|\d+ (passed|completed)/i);
      // Every piece says its kind, never "Output", and is drawn once.
      expect(seen.eyebrows.length).toBeGreaterThan(0);
      for (const eyebrow of seen.eyebrows) expect(eyebrow).toMatch(/^(Code|Command|File|Plan|Text|Workflow)( · |$)/);
      expect(new Set(seen.ids).size).toBe(seen.ids.length);
      expect(shown.errors).toEqual([]);
      await shown.close();
    }
  });

  test("TR-12: a comment on 5.4 is followed to 6.4 when a step goes in before it", async ({ browser }) => {
    test.setTimeout(300_000);
    const { published_at } = cli.build as { published_at?: string };
    const seed = liveSeed();
    const reader = (seed.profiles as { id: string }[])[0];
    const comment = {
      id: "30000003-0000-4000-8000-00000000c001", build_id: cli.build.id, author_id: reader.id, parent_id: null, body: "Does this fail on Windows too?",
      target_kind: "step", node_id: COMMAND_54, session_key: null, part_key: null, work: null, is_hidden: false, deleted_at: null, created_at: "2026-11-12T09:00:00Z", updated_at: "2026-11-12T09:00:00Z", like_count: 0, reply_count: 0,
    };
    // A posted build, open in the composer: what its comments point at is there to follow.
    const posted = { ...seed, builds: (seed.builds as Record<string, unknown>[]).map((row) => ({ ...row, status: "published", published_at: published_at ?? "2026-11-11T09:00:00Z" })), build_comments: [comment] };
    const draft = await open(browser, posted, `/compose/${cli.build.id}`);
    const { page } = draft;
    await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
    const piece = page.locator(`[data-testid="output-tile"][data-skel-id="${COMMAND_54}"]`);
    await bring(page, COMMAND_54, 300);
    await piece.click();
    await expect(page.getByTestId("details-comment")).toContainText("on 5.4");
    await page.getByRole("button", { name: "Add step" }).nth(1).click();
    await page.getByRole("menu", { name: "Add step" }).getByRole("menuitem", { name: /^Prompt/ }).first().click();
    const box = page.getByPlaceholder("Add a prompt to this session").first();
    await box.fill("Read the v1 fixtures before migrating");
    await box.press("Enter");
    await expect(piece).toHaveAttribute("aria-label", /^6\.4 /);
    await piece.click();
    await expect(page.getByTestId("details-comment")).toContainText("on 6.4");
    await expect(page.getByTestId("details-comment")).toContainText("Does this fail on Windows too?");
    await expect(page.getByTestId("details-line").first()).toHaveText("Command 6.4 · was 5.4");
    await bring(page, STEP_5, 270);
    await frame(page, "11-composer-moved-piece");
    expect(draft.errors).toEqual([]);
    await draft.close();
  });

  test("contact sheets: each frame beside its picture", async ({ browser }) => {
    test.setTimeout(120_000);
    const pictures = readdirSync(PICTURES).filter((name) => name.endsWith(".jpg")).sort();
    expect(pictures).toHaveLength(14);
    for (const picture of pictures) {
      const stem = picture.replace(/\.jpg$/, "");
      const taken = `${OUT}/${stem}.png`;
      await contactSheet(browser, { frame: existsSync(taken) ? taken : null, picture: `${PICTURES}/${picture}`, out: `${SHEETS}/${stem}.jpg`, label: stem });
    }
  });
});
