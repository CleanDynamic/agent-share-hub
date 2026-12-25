// LP-00 Part 3: the loops walk. One frame for each picture in design/reference/loops/pictures/, named after it, taken on the real pages
// with the CLI build and its LP sample data (e2e/fixtures/map-visualiser/loops.ts); the making flows are walked on `cli-plain`, the same
// build without it, so each one is made from nothing. As the pictures were drawn: dusk, 1440 at scale 1.5, a phone at 390 at scale 3.
// Then a contact sheet of each frame beside its picture. Frames go to test-results/loops/, sheets to test-results/loops/sheets/.
//
// It passes today: each frame is today's page. A picture whose group, window or flow does not exist yet has no frame, and its sheet
// says "Not taken yet". Each later prompt has its own step below, empty until that prompt fills it and turns it on.
//
//   01-bp-planner        /b2/cli-typed-config, Step 1        LP-01, LP-05
//   02-bp-swarm          the same, Step 3                    LP-05
//   03-w-swarm           the fan-out's window                LP-05
//   04-bp-parallel       the same, Session 4                 LP-01, LP-05
//   05-w-group           the group's window                  LP-05
//   06-bp-join           the same, Step 14                   LP-03
//   07-bp-loop           the same, Step 15                   LP-05
//   08-w-loop            the loop's window                   LP-02, LP-05, LP-09
//   09-w-copy            Copy the loop                       LP-10
//   10-comp-proposal     /compose/<cli>, an import           LP-07
//   11-m-session-menu    /compose/<cli-plain>, Session 4     LP-06
//   12, 13-m-group       the same, the sessions question     LP-06
//   14-m-step-menu       the same, Step 11's options         LP-06
//   15, 16-m-loop        the same, the loop's questions      LP-06
//   17, 18-m-fan         the same, the fan-out's questions   LP-06
//   19-m-add             the same, Add step                  LP-06
//   20-m-text            the same, started by text           LP-06
//   21-m-join            the same, the input picker          LP-03
//   22-mob-parallel      the build at 390, Session 4         LP-12
//   23-mob-loop          the same, Session 6                 LP-12
import { expect, test, type Browser, type Page } from "@playwright/test";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";

import { installFakeDb } from "../a11y/fakeDb";
import { MAP_VISUALISER_BUILDS, seedFor } from "../fixtures/map-visualiser";
import { beforeProposal, TASK_TITLE, withNewerSettings, withTasks } from "../fixtures/map-visualiser/loops";
import { servePictures } from "../fixtures/map-visualiser/storage";
import { draftSeed } from "../map-visualiser/composer";
import { signIn } from "../pagestate/network";
import { readZip, writeZip } from "../../src/lib/build/zip";
import { readIntakeFile } from "../../supabase/functions/_shared/intake/read-file.ts";
import { contactSheet } from "../tile-rule/sheet";

const OUT = "test-results/loops";
const SHEETS = `${OUT}/sheets`;
const PICTURES = "design/reference/loops/pictures";

const { cli, "cli-plain": plain } = MAP_VISUALISER_BUILDS;
/** A step of a build by its title: the walk names steps as the pictures do, never by a number the series could change. */
const idOf = (build: typeof cli, title: string): string => {
  const row = build.nodes.find((node) => node.title === title);
  if (!row) throw new Error(`no step "${title}" in ${build.build.slug}`);
  return row.id as string;
};
const PLANNER = idOf(cli, "List every config read in the codebase");
const FAN_OUT = idOf(cli, "Find every open issue about config and say what each needs");
const BESIDE = idOf(cli, "Replace reads in build and serve");
const JOIN = idOf(cli, "Merge the three branches");
const DEFINES = idOf(cli, "Have an agent review every change before you stop");
const LOOP = idOf(cli, "Make every schema error name the file and the line");

/** A fixture with the text and command node types live, as TR-05's and TR-06's migrations leave the registry. */
function live(seed: Record<string, unknown[]>): Record<string, unknown[]> {
  const like = (seed.node_types as Record<string, unknown>[]).find((row) => row.key === "code");
  return { ...seed, node_types: [...seed.node_types, ...["text", "command"].map((key) => ({ ...like, key, label: key, category: "artefact", is_active: true }))] };
}

async function open(browser: Browser, seed: Record<string, unknown[]>, path: string, phone = false, theme = "dusk"): Promise<{ page: Page; errors: string[]; close: () => Promise<void> }> {
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 1000 }, deviceScaleFactor: phone ? 3 : 1.5, colorScheme: "dark", reducedMotion: "reduce", isMobile: phone, hasTouch: phone });
  const page = await ctx.newPage();
  await page.addInitScript((name) => window.localStorage.setItem("bg-theme", name), theme);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  await installFakeDb(page, live(seed));
  await servePictures(page);
  await signIn(page);
  await page.goto(path, { waitUntil: "load" });
  return { page, errors, close: () => ctx.close() };
}
const read = (browser: Browser, id: string, phone = false) => open(browser, seedFor("cli"), `/b2/${cli.build.slug}#node-${id}`, phone);
const compose = async (browser: Browser, name: "cli" | "cli-plain" = "cli-plain", phone = false) => {
  const shown = await open(browser, draftSeed(name) as Record<string, unknown[]>, `/compose/${(name === "cli" ? cli : plain).build.id}`, phone);
  await shown.page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
  return shown;
};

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

test.describe("the loops walk", () => {
  // The sheets read the frames the steps before them take.
  test.describe.configure({ mode: "serial" });
  test.beforeAll(() => mkdirSync(SHEETS, { recursive: true }));

  test("LP-00: the build page on the sample data, at 1440 and 390", async ({ browser }) => {
    test.setTimeout(300_000);
    for (const [name, id, phone] of [["01-bp-planner", PLANNER, false], ["02-bp-swarm", FAN_OUT, false], ["04-bp-parallel", BESIDE, false], ["06-bp-join", JOIN, false], ["07-bp-loop", LOOP, false], ["22-mob-parallel", BESIDE, true], ["23-mob-loop", LOOP, true]] as const) {
      const shown = await read(browser, id, phone);
      await bring(shown.page, id, phone ? 160 : 260);
      await frame(shown.page, name);
      expect(shown.errors, name).toEqual([]);
      await shown.close();
    }
  });

  test("LP-00: the composer on the build without it, where each making flow starts", async ({ browser }) => {
    test.setTimeout(300_000);
    const shown = await compose(browser);
    const { page } = shown;
    // Session 4's menu, Step 11's menu and Add step, as they stood before LP-06: its own step takes 11, 14 and 19 again.
    await bring(page, idOf(plain, "Replace reads in build and serve"), 320);
    await page.getByRole("button", { name: /^Session 4 options/ }).first().click();
    await expect(page.getByRole("menu").first()).toBeVisible();
    await frame(page, "11-m-session-menu");
    await page.keyboard.press("Escape");
    const step = page.locator(`[data-node-id="${idOf(plain, "Turn schema errors into plain messages")}"]`).first();
    await bring(page, idOf(plain, "Turn schema errors into plain messages"), 320);
    await step.getByRole("button", { name: /options/i }).first().click();
    await expect(page.getByRole("menu").first()).toBeVisible();
    await frame(page, "14-m-step-menu");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Add step" }).nth(5).click();
    await expect(page.getByRole("menu", { name: "Add step" })).toBeVisible();
    await frame(page, "19-m-add");
    expect(shown.errors).toEqual([]);
    await shown.close();
  });

  test("LP-01: counts say what they count, and a session's branch and the sessions beside it (01, 04)", async ({ browser }) => {
    test.setTimeout(300_000);
    for (const phone of [false, true]) {
      const beside = await read(browser, BESIDE, phone);
      const line = beside.page.getByTestId("facts-line").filter({ hasText: "feat/wire-commands" });
      await expect(line).toContainText("feat/wire-commands · Ran beside Sessions 5 and 6");
      await line.getByRole("button", { name: "Session 6" }).click();
      await expect(beside.page.locator(":focus")).toContainText("Session 6");
      await expect(beside.page.getByText(/delegated agent|worker setup|Several at the same time ·/)).toHaveCount(0);
      expect(beside.errors).toEqual([]);
      await beside.close();
      // Step 1's facts, in the viewer a press opens.
      const { page, errors, close } = await read(browser, PLANNER, phone);
      await bring(page, PLANNER, 160);
      await page.locator(`[data-node-id="${PLANNER}"] h3`).first().click();
      const facts = page.getByTestId("prompt-facts");
      await expect(facts).toContainText("Planner model");
      await expect(facts).toContainText("84,000 across 3 subagents");
      await facts.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${OUT}/lp-01-facts${phone ? "-390" : ""}.png` });
      expect(errors).toEqual([]);
      await close();
    }
  });

  test("LP-02: the window of a piece that defines something opens on the definition (08)", async ({ browser }) => {
    test.setTimeout(300_000);
    for (const phone of [false, true]) {
      const { page, errors, close } = await read(browser, DEFINES, phone);
      await bring(page, DEFINES, 160);
      const settings = page.locator('[data-testid="output-tile"]', { hasText: ".claude/settings.json" }).first();
      const review = page.locator('[data-testid="output-tile"]', { hasText: ".claude/agents/review.md" }).first();
      for (const tile of [settings, review]) await expect(tile.getByRole("button", { name: "Defines Reviews repeat" })).toBeVisible();
      await page.screenshot({ path: `${OUT}/lp-02-mark${phone ? "-390" : ""}.png` });
      // A phone's tile has no Open link: the whole tile opens it.
      await settings.getByText(phone ? ".claude/settings.json" : "Open code").click();
      const dialog = page.getByRole("dialog").filter({ has: page.getByTestId("defined-used-by") });
      await expect(dialog.getByTestId("part-text")).toContainText("hooks");
      await expect(dialog.getByTestId("defined-file")).toHaveText(".claude/agents/review.md");
      await expect(dialog.getByTestId("defined-sentence")).toContainText("When Claude Code stops after a change, a review agent reads the diff.");
      await page.waitForTimeout(300);
      await frame(page, `lp-02-window-${phone ? 390 : 1440}`);
      // The group it defines, in its own window (LP-05).
      await dialog.getByTestId("defined-group").click();
      await expect(page.getByTestId("group-window").getByRole("heading", { name: "Reviews repeat" })).toBeVisible();
      expect(errors).toEqual([]);
      await close();
    }
  });

  test("LP-03: the join, and what each session says of it (06)", async ({ browser }) => {
    test.setTimeout(300_000);
    for (const phone of [false, true]) {
      const { page, errors, close } = await read(browser, JOIN, phone);
      await bring(page, JOIN, phone ? 160 : 260);
      const inputs = page.locator(`#step-${JOIN}, [data-node-id="${JOIN}"]`).first().getByTestId("step-inputs");
      await expect(inputs.getByTestId("step-input")).toHaveText(["feat/wire-commandsS4", "test/v1-fixturesS5", "fix/error-messagesS6"]);
      await frame(page, phone ? "lp-03-join-390" : "06-bp-join");
      // On the page a branch goes to its session.
      await inputs.getByRole("button", { name: "feat/wire-commands, Branch · Session 4" }).click();
      await expect(page.locator(":focus")).toContainText("Session 4");
      // VW-01: what a step takes in is the desktop panel's; the phone's block has no links.
      if (phone) {
        expect(errors).toEqual([]);
        await close();
        continue;
      }
      // In the step's viewer it opens its session's window, which says where the work came together and goes back there.
      await bring(page, JOIN, 160);
      const card = page.locator(`#step-${JOIN}, [data-node-id="${JOIN}"]`).first();
      await card.getByRole("button", { name: "Open manual step" }).last().click();
      const links = page.getByTestId("step-viewer").locator("[data-viewer-rows]").filter({ hasText: "feat/wire-commands" });
      await expect(links.locator("[data-step-piece]").filter({ hasText: /S[456]$/ })).toHaveCount(3);
      await frame(page, "lp-03-viewer-1440");
      await links.getByRole("button", { name: "test/v1-fixtures, Branch · Session 5" }).click();
      const together = page.getByRole("button", { name: "Came together in Step 14: Merge the three branches" });
      await expect(together).toBeVisible();
      await frame(page, "lp-03-session-1440");
      await together.click();
      await expect(together).toHaveCount(0);
      await expect(links).toContainText("test/v1-fixtures");
      expect(errors).toEqual([]);
      await close();
    }
  });

  test("LP-03: a manual step made by hand picks its inputs from any session (21)", async ({ browser }) => {
    test.setTimeout(300_000);
    for (const phone of [false, true]) {
      const { page, errors, close } = await compose(browser, "cli", phone);
      // A phone opens with the later sessions closed: its own Add puts the step at the end.
      await (phone ? page.getByRole("button", { name: "Add", exact: true }) : page.getByRole("button", { name: "Add step" }).nth(5)).click();
      await page.getByRole("menuitem", { name: /^Manual step/ }).or(page.getByRole("dialog").getByRole("button", { name: /^Manual step/ })).first().click();
      const dialog = page.getByRole("dialog");
      await dialog.getByTestId("progression-next").click();
      await expect(dialog.getByRole("heading", { name: "What did you bring together?" })).toBeVisible();
      // Added in Session 6: it and the two it ran beside come first, in build order. Added at the end, in Session 9, which ran beside none:
      // Sessions 4 to 6 came together in Step 14, so the newest come first. Nothing is ticked.
      const heads = dialog.getByTestId("input-checklist").getByRole("group");
      for (const [at, head] of (phone ? ["Session 9", "Session 8", "Session 7"] : ["Session 4", "Session 5", "Session 6"]).entries()) await expect(heads.nth(at)).toContainText(head);
      await expect(dialog.getByRole("checkbox", { checked: true })).toHaveCount(0);
      const find = dialog.getByRole("searchbox", { name: "Find a piece or branch" });
      for (const branch of ["feat/wire-commands", "test/v1-fixtures"]) {
        await find.fill(branch);
        await dialog.getByRole("checkbox", { name: new RegExp(`^${branch}`) }).check();
      }
      await find.fill("branch");
      await expect(dialog.getByTestId("input-check-row").filter({ hasText: "of changes" }).first()).toBeVisible();
      await page.waitForTimeout(300);
      await frame(page, phone ? "lp-03-bring-390" : "21-m-join");
      await dialog.getByTestId("progression-next").click();
      await dialog.getByRole(phone ? "radio" : "button", { name: "Terminal" }).click();
      await dialog.getByTestId("progression-next").click();
      await dialog.getByLabel("Line 1").fill("Merge the branches");
      await dialog.getByTestId("progression-next").click();
      await dialog.getByTestId("progression-next").click();
      await dialog.getByTestId("progression-save").click();
      // It is in the last session, which a phone keeps closed until it is pressed.
      if (phone) await page.getByRole("button", { name: "Expand Session 9" }).click();
      await expect(page.getByRole("group", { name: "2 inputs" }).filter({ hasText: "feat/wire-commands" })).toContainText("test/v1-fixturesS5", { timeout: 20_000 });
      expect(errors).toEqual([]);
      await close();
    }
  });

  test("LP-04: one reader and one writer for the build's links", async ({ browser }) => {
    test.setTimeout(300_000);
    for (const phone of [false, true]) {
      const { page, errors, close } = await compose(browser, "cli", phone);
      const opener = page.getByRole("button", { name: "Open group: 3 sessions ran beside each other" });
      await opener.scrollIntoViewIfNeeded();
      await opener.click();
      const dialog = page.getByTestId("group-window");
      await expect(dialog.getByTestId("build-sentence").first()).toContainText("Sessions 4, 5 and 6 ran beside each other");
      await dialog.getByRole("button", { name: "Edit sentences" }).click();
      // Another sentence, in the builder's own words, written down as text.
      await dialog.getByRole("button", { name: /Add a sentence/ }).click();
      await page.getByText("Something else, in your words").first().click();
      const words = dialog.getByTestId("sentence-editor").getByRole("textbox").first();
      await words.fill("They <b>shared</b> one database.");
      await words.press("Tab");
      await dialog.getByRole("button", { name: "Done editing" }).click();
      await expect(dialog.getByTestId("build-sentence")).toHaveCount(2, { timeout: 20_000 });
      await expect(dialog.getByTestId("group-window-sentences")).toContainText("They <b>shared</b> one database.");
      await frame(page, `lp-04-sentences-${phone ? 390 : 1440}`);
      // Kept by the page, not by the window.
      await dialog.getByRole("button", { name: "Done", exact: true }).click();
      await expect(page.locator('[data-group-kind="beside"]').first()).toContainText("one database.");
      expect(errors).toEqual([]);
      await close();
    }
  });

  test("LP-05: the four groups and their windows (01, 02, 03, 04, 05, 07, 08)", async ({ browser }) => {
    test.setTimeout(400_000);
    for (const phone of [false, true]) {
      const size = phone ? "-390" : "";
      const shoot = (page: Page, picture: string, name: string) => frame(page, phone ? `lp-05-${name}-390` : picture);
      const to = async (page: Page, selector: string, top: number) => {
        await page.locator(selector).first().waitFor({ timeout: 60_000 });
        await page.evaluate(([one, at]) => window.scrollBy(0, (document.querySelector(one as string)?.getBoundingClientRect().top ?? 0) - (at as number)), [selector, top] as const);
        await page.waitForTimeout(400);
      };

      // The planner: its plan, its tasks, then what combined them.
      const planner = await read(browser, PLANNER, phone);
      await bring(planner.page, PLANNER, phone ? 100 : 160);
      await expect(planner.page.getByTestId("delegated-toggle").first()).toHaveText("3 delegated tasks");
      await expect(planner.page.getByTestId("combines").first()).toContainText("Combines 1.2, 1.3 and 1.4");
      await shoot(planner.page, "01-bp-planner", "planner");
      expect(planner.errors).toEqual([]);
      await planner.close();

      // The agents a step started, and their window.
      const fan = await read(browser, FAN_OUT, phone);
      await bring(fan.page, FAN_OUT, phone ? 100 : 260);
      const started = fan.page.getByTestId("started-group").first();
      await expect(started).toContainText("How many ran at once: Not recorded · 14 conversations were not supplied");
      await shoot(fan.page, "02-bp-swarm", "swarm");
      await started.getByRole("button", { name: "Show the 20 tasks" }).click();
      await expect(started.getByTestId("sent-with-tile")).toHaveCount(6);
      await fan.page.getByRole("button", { name: "Open group: 20 agents from 2 setups" }).first().click();
      await expect(fan.page.getByTestId("group-window")).toContainText("Issue reader · v1");
      await fan.page.waitForTimeout(300);
      await shoot(fan.page, "03-w-swarm", "swarm-window");
      expect(fan.errors).toEqual([]);
      await fan.close();

      // The sessions beside each other; a member in another part goes to its own place; the window.
      const beside = await read(browser, BESIDE, phone);
      await to(beside.page, '[data-group-kind="beside"]', phone ? 80 : 140);
      await expect(beside.page.locator('[data-group-kind="beside"]').first().getByTestId("group-session").nth(2)).toContainText("in Part 3");
      await shoot(beside.page, "04-bp-parallel", "parallel");
      await beside.page.getByRole("button", { name: "Open group: 3 sessions ran beside each other" }).first().click();
      const group = beside.page.getByTestId("group-window");
      await expect(group.getByTestId("group-window-joined")).toContainText("Merge the three branches");
      await beside.page.waitForTimeout(300);
      await shoot(beside.page, "05-w-group", "parallel-window");
      // The step it came together in, from the window, by its own address.
      await group.getByRole("button", { name: /^Step 14: Merge the three branches/ }).click();
      await expect(group).toHaveCount(0);
      expect(beside.errors).toEqual([]);
      await beside.close();

      // The loop: a link into a folded turn opens it; the rest stay folded until asked for.
      const loop = await read(browser, LOOP, phone);
      await to(loop.page, '[data-group-kind="loop"]', phone ? 80 : 200);
      await expect(loop.page.getByTestId("folded-turns").first()).toContainText("2 turns folded here");
      await shoot(loop.page, "07-bp-loop", "loop");
      await loop.page.getByRole("button", { name: "Open loop: Reviews repeat" }).first().click();
      const window_ = loop.page.getByTestId("group-window");
      await expect(window_.getByTestId("group-window-tasks")).toContainText("4 turns recorded");
      await loop.page.waitForTimeout(300);
      await shoot(loop.page, "08-w-loop", "loop-window");
      await window_.getByRole("button", { name: "Done", exact: true }).click();
      expect(loop.errors).toEqual([]);
      await loop.close();
      const deep = await read(browser, idOf(cli, "Count the lines in YAML from one"), phone);
      await expect(deep.page.getByTestId("turn-of").filter({ hasText: "turn 2" }).first()).toBeVisible({ timeout: 60_000 });
      await deep.page.screenshot({ path: `${OUT}/lp-05-folded-turn${size}.png` });
      expect(deep.errors).toEqual([]);
      await deep.close();
    }
  });

  for (const phone of [false, true]) {
    const size = phone ? 390 : 1440;
    test(`LP-06: every group made by hand, from the build with none, at ${size} (11 to 20)`, async ({ browser }) => {
      test.setTimeout(400_000);
      const { page, errors, close } = await compose(browser, "cli-plain", phone);
      const shoot = (name: string, shown = page) => frame(shown, phone ? `lp-06-${name}-390` : name);
      const flow = page.getByTestId("link-making");
      const next = () => flow.getByTestId("progression-next").click();
      const done = () => flow.getByTestId("progression-primary").click();
      const says = (words: string) => flow.getByText(words, { exact: true }).click();
      const card = (title: string) => page.locator(`[data-node-id="${idOf(plain, title)}"]`).first();
      const stepMenu = async (title: string) => {
        // On a phone a session is folded until it is asked for.
        const folded = page.getByRole("button", { name: "Expand Session 2" });
        if (phone && (await folded.count())) await folded.click();
        await bring(page, idOf(plain, title), phone ? 200 : 320);
        await card(title).getByRole("button", { name: /options/i }).first().click();
      };
      const item = (name: string | RegExp) => page.getByRole("menuitem", { name });

      // Ran beside other sessions: Session 4's menu, its two questions, and a step added for where the work came together.
      const four = page.getByRole("button", { name: /^Session 4 options/ }).first();
      await four.waitFor({ timeout: 60_000 });
      await four.evaluate((button) => window.scrollBy(0, button.getBoundingClientRect().top - 240));
      await four.click();
      await expect(item("Ran beside other sessions…")).toBeVisible();
      await page.waitForTimeout(250);
      await shoot("11-m-session-menu");
      await item("Ran beside other sessions…").click();
      for (const n of [5, 6]) await flow.getByText(new RegExp(`^Session ${n} · `)).first().click();
      await shoot("12-m-group-1");
      await next();
      await says("Add a step for it");
      await shoot("13-m-group-2");
      await done();
      const beside = page.locator('[data-group-kind="beside"]').first();
      await expect(beside).toContainText("3 sessions ran beside each other", { timeout: 20_000 });
      await expect(page.getByText("Brought the work of 3 sessions together").first()).toBeVisible();
      await beside.scrollIntoViewIfNeeded();
      await shoot("lp-06-made-beside");

      // Agents this step started: only what was recorded, and no conversation needed.
      await stepMenu("Summarise the 40 config issues");
      await item("Agents this step started…").click();
      await flow.getByLabel("Agents: number").fill("20");
      await shoot("17-m-fan-1");
      await next();
      await says("Chosen during the work");
      await shoot("18-m-fan-2");
      await next();
      await says("config-issues.md");
      await done();
      await expect(page.getByTestId("started-group").first()).toContainText("20 conversations were not supplied", { timeout: 20_000 });

      // Repeats: the steps selected first, on a computer with Ctrl held.
      if (!phone) {
        const turns = ["Tests for build and serve", "Tests for deploy and init", "312 tests pass"];
        for (const title of turns) {
          await bring(page, idOf(plain, title), 320);
          await card(title).locator("h3").first().click({ modifiers: ["ControlOrMeta"] });
        }
        await stepMenu(turns[2]);
        await expect(item("Repeats… · 3 selected")).toBeVisible();
        await page.waitForTimeout(250);
        await shoot("14-m-step-menu");
        await item("Repeats… · 3 selected").click();
        // The builder asked each time: nothing is made.
        await says("I asked each time");
        await done();
        await expect(flow).toHaveCount(0);
        await expect(page.locator('[data-group-kind="loop"]')).toHaveCount(0);
        await stepMenu(turns[2]);
        await item("Repeats… · 3 selected").click();
        await says("Describe it instead");
        await flow.getByLabel("What happened").fill("When the tests failed, I sent the errors back. Repeat until all of them passed.");
        await shoot("15-m-loop-1");
        await next();
        await expect(flow.getByLabel("Stop")).toHaveValue("Until all of them passed");
        await flow.getByLabel("What repeats?").fill("test fixes");
        await shoot("16-m-loop-2");
        await next();
        await done();
        const loop = page.locator('[data-group-kind="loop"]').first();
        await expect(loop).toContainText("Test fixes repeat", { timeout: 20_000 });
        // Its window: back into its questions, then the group alone removed.
        await loop.getByRole("button", { name: /^Open loop: / }).click();
        const shown = page.getByTestId("group-window");
        await shown.getByTestId("group-window-edit").click();
        await expect(flow.getByTestId("progression-review")).toContainText("Until all of them passed");
        await shoot("lp-06-edit");
        await page.keyboard.press("Escape");
        await loop.getByRole("button", { name: /^Open loop: / }).click();
        await shown.getByTestId("group-window-remove").click();
        await expect(page.locator('[data-group-kind="loop"]')).toHaveCount(0, { timeout: 20_000 });
        for (const title of turns) await expect(card(title)).toBeVisible();

        // Text inside a step was already in Add step (TR-10).
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: "Add step" }).nth(2).click();
        const add = page.getByRole("menu", { name: "Add step" });
        await expect(add).toBeVisible();
        await shoot("19-m-add");
        await add.getByRole("menuitem", { name: /^Text/ }).click();
        await expect(page.getByRole("dialog").first()).toBeVisible();
        await page.waitForTimeout(300);
        await shoot("20-m-text");
      }
      expect(errors).toEqual([]);
      await close();
    });
  }

  for (const phone of [false, true]) {
    test(`LP-07: an import proposes, the builder confirms, at ${phone ? 390 : 1440} (10)`, async ({ browser }) => {
      test.setTimeout(300_000);
      const seed = draftSeed("cli") as Record<string, Record<string, unknown>[]>;
      const proposed = { ...seed, builds: seed.builds.map((row) => (row.id === cli.build.id ? { ...row, making: beforeProposal(row.making as Record<string, unknown>) } : row)) };
      const { page, errors, close } = await open(browser, proposed, `/compose/${cli.build.id}`, phone);
      await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
      const show = async () => {
        if (phone) await page.getByTestId("proposal-show").click();
        return page.getByTestId("proposal-panel");
      };
      let panel = await show();
      await expect(panel.getByTestId("proposal-why")).toHaveText("Each worked in its own worktree of typed-config");
      await expect(panel.getByRole("checkbox")).toHaveCount(3);
      await expect(panel.getByTestId("proposal-where")).toContainText("Step 14 · Merge the three branches");
      await expect(page.locator('[data-testid="link-group"][data-group-kind="beside"]')).toHaveCount(0);
      if (!phone) await bring(page, idOf(cli, "Replace reads in build and serve"), 480);
      await frame(page, phone ? "lp-07-proposal-390" : "10-comp-proposal");
      // Not now leaves the build as it was, and it does not ask again.
      await panel.getByRole("button", { name: "Not now" }).click();
      await expect(page.getByTestId("proposal-panel")).toHaveCount(0);
      await expect(page.locator('[data-testid="link-group"][data-group-kind="beside"]')).toHaveCount(0);
      await page.getByRole("button", { name: "Undo", exact: true }).click();
      panel = await show();
      await panel.getByRole("button", { name: "Group them" }).click();
      const group = page.locator('[data-testid="link-group"][data-group-kind="beside"]').first();
      await expect(group).toContainText("3 sessions ran beside each other");
      await expect(page.getByTestId("proposal-panel")).toHaveCount(0);
      await group.evaluate((box) => window.scrollBy(0, box.getBoundingClientRect().top - 120));
      await frame(page, `lp-07-grouped-${phone ? 390 : 1440}`);
      expect(errors).toEqual([]);
      await close();
    });
  }
  /* Not pictures: two real files, dropped on /compose/start, read by the function's own code. */
  const LP08 = "supabase/functions/_shared/intake/readers/fixtures/lp-08";
  for (const [name, files, words, tasks] of [
    ["claude-code-loop", ["session.jsonl", "subagents/agent-c3a1.jsonl", "subagents/agent-d4b2.jsonl", ".claude/settings.json", "worktrees.txt"], "2 prompts", ["Survey the readers", "Survey the writers"]],
    ["codex-child", ["session.jsonl", "threads/child.jsonl"], "2 prompts", ["checker"]],
  ] as const) {
    test(`LP-08: the readers keep parentage, and take a repeated history out (${name})`, async ({ browser }) => {
      test.setTimeout(300_000);
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: "dark", reducedMotion: "reduce" });
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
      const db = await installFakeDb(page, live(draftSeed("cli") as Record<string, unknown[]>), {
        functions: {
          "parse-transcript": (body) => {
            const file = readIntakeFile(String(body.raw_text), { session_id: "5e551000-0000-4000-8000-000000000011" }, new Set(["text", "command"]));
            if (file.kind !== "read") throw new Error("refused");
            return file.result;
          },
        },
      });
      await signIn(page);
      await page.goto("/compose/start", { waitUntil: "load" });
      await page.getByRole("button", { name: "Choose a file" }).waitFor({ timeout: 90_000 });
      const zip = writeZip(files.map((file) => ({ path: `session/${file}`, data: new TextEncoder().encode(readFileSync(`${LP08}/${name}/${file}`, "utf8")) })));
      await page.locator('input[type="file"][accept*=".jsonl"]').setInputFiles({ name: "session.zip", mimeType: "application/zip", buffer: Buffer.from(zip) });
      const review = page.locator('[data-visual-slot="intake-proposal"]');
      await expect(review).toContainText(words);
      if (name === "codex-child") await expect(review).toContainText("records repeated from the session that started it were left out");
      await frame(page, `lp-08-review-${name}`);
      await page.getByRole("button", { name: /^Add \d+ to the draft$/ }).click();
      await expect(page).toHaveURL(/\/compose\/[0-9a-f-]{36}$/);
      await page.getByTestId("sandbox-build-head-row").or(page.getByTestId("step-card")).first().waitFor({ timeout: 90_000 });
      const build = new URL(page.url()).pathname.split("/").pop();
      const made = (db.tables.get("build_nodes") ?? []).filter((node) => node.build_id === build);
      const first = (kind: string) => made.filter((node) => node.type === kind);
      expect(first("agent_config").map((node) => node.title)).toEqual(tasks);
      for (const task of tasks) await expect(page.getByText(task).first()).toBeVisible();
      if (name === "claude-code-loop") {
        const panel = page.getByTestId("proposal-panel");
        await expect(panel).toContainText("2 agents");
        await panel.getByRole("button", { name: "Not now" }).click();
        await expect(panel).toContainText("The Stop hook started 2 more turns");
        await frame(page, `lp-08-proposal-${name}`);
        await panel.getByRole("button", { name: "Group them" }).click();
        await expect(page.locator('[data-testid="link-group"][data-group-kind="loop"]').first()).toBeVisible();
        // The group is drawn before its rows are saved.
        const file = () => (db.tables.get("build_nodes") ?? []).find((node) => node.build_id === build && node.type === "code") as { payload: { filename?: string; defines?: string[] } };
        expect(file().payload.filename).toBe(".claude/settings.json");
        await expect.poll(() => file().payload.defines?.length, { timeout: 15_000 }).toBe(1);
      }
      await frame(page, `lp-08-composer-${name}`);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
  for (const phone of [false, true]) {
    test(`LP-09: a turn is pinned to the version it used, at ${phone ? 390 : 1440} (08)`, async ({ browser }) => {
      test.setTimeout(300_000);
      const size = phone ? 390 : 1440;
      // A reader: the loop says which version its lines are from, and a turn the version it used.
      const reader = await read(browser, LOOP, phone);
      await reader.page.getByRole("button", { name: "Open loop: Reviews repeat" }).first().click();
      const shown = reader.page.getByTestId("group-window");
      await expect(shown.getByTestId("group-window-lines-from")).toHaveText("From settings.json, version 2");
      await expect(shown.getByTestId("group-window-older")).toHaveText("Older turns used version 1");
      await reader.page.waitForTimeout(300);
      await frame(reader.page, phone ? "lp-09-loop-window-390" : "08-w-loop");
      expect(reader.errors).toEqual([]);
      await reader.close();

      // The builder, with a version 3 after the last turn: told of it, nothing changed until its lines are read again and saved.
      const seed = draftSeed("cli") as Record<string, Record<string, unknown>[]>;
      const mine = seed.build_nodes.filter((node) => node.build_id === cli.build.id);
      const newer = { ...seed, build_nodes: [...seed.build_nodes, ...withNewerSettings(mine as never).slice(mine.length)] };
      const { page, errors, close } = await open(browser, newer, `/compose/${cli.build.id}#node-${LOOP}`, phone);
      const loop = page.locator('[data-testid="link-group"][data-group-kind="loop"]').first();
      const folded = page.getByRole("button", { name: "Expand Session 6" });
      await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
      await loop.or(folded).first().waitFor({ timeout: 60_000 });
      if (await folded.isVisible()) await folded.click();
      await loop.getByRole("button", { name: "Open loop: Reviews repeat" }).click();
      const window_ = page.getByTestId("group-window");
      await expect(window_.getByTestId("group-window-newer")).toContainText("settings.json has a version 3. These lines are from version 2.");
      await expect(window_).toContainText("Claude Code stops after a change");
      await page.waitForTimeout(300);
      await frame(page, `lp-09-newer-${size}`);
      await window_.getByRole("button", { name: "Read the lines again" }).click();
      const flow = page.getByTestId("link-making");
      await expect(flow.getByTestId("read-again-line").first()).toContainText("Claude Code stops after a change");
      await page.waitForTimeout(300);
      await frame(page, `lp-09-read-again-${size}`);
      await flow.getByRole("button", { name: "Save these lines" }).click();
      await expect(flow).toHaveCount(0);
      await loop.getByRole("button", { name: "Open loop: Reviews repeat" }).click();
      await expect(window_.getByTestId("group-window-lines-from")).toHaveText("From settings.json, version 3");
      // The turns keep the version they used.
      await expect(window_.getByTestId("group-window-older")).toHaveText("Older turns used version 1");
      await expect(window_).toContainText("After 3 reviews, or when the builder stops it");
      expect(errors).toEqual([]);
      await close();
    });
  }
  for (const phone of [false, true]) {
    test(`LP-10: Copy gives the definition and what it needs, at ${phone ? 390 : 1440} (09)`, async ({ browser }) => {
      test.setTimeout(300_000);
      const size = phone ? 390 : 1440;
      // The build's read embeds its builder, which the fake database does not do by itself.
      const seed = seedFor("cli") as Record<string, Record<string, unknown>[]>;
      const maker = seed.profiles[0];
      const { page, errors, close } = await open(browser, { ...seed, builds: [{ ...seed.builds[0], maker }] }, `/b2/${cli.build.slug}#node-${LOOP}`, phone);
      const loop = page.locator('[data-testid="link-group"][data-group-kind="loop"]').first();
      await loop.getByRole("button", { name: "Copy the loop: Reviews repeat" }).click();
      const copy = page.getByTestId("group-copy");
      await expect(copy.getByRole("heading", { name: "Reviews repeat" })).toBeFocused();
      await expect(copy.getByTestId("group-copy-credit")).toHaveText(`From ${cli.build.title} by @${maker.username}`);
      await expect(copy.getByTestId("group-copy-needs")).toContainText("{base_branch} and {max_reviews} in review.md");
      await page.waitForTimeout(300);
      await frame(page, phone ? "lp-10-copy-390" : "09-w-copy");

      // The download is the files the window names, and nothing a turn said.
      const [download] = await Promise.all([page.waitForEvent("download"), copy.getByTestId("group-copy-download").click()]);
      expect(download.suggestedFilename()).toMatch(/\.zip$/);
      const files = readZip(readFileSync((await download.path()) as string)).map(({ path, data }) => [path, new TextDecoder().decode(data)]);
      expect(files.map(([path]) => path)).toEqual([".claude/settings.json", ".claude/agents/review.md", "README.md"]);
      for (const [, text] of files) expect(text).not.toContain("Make every schema error name the file and the line");
      await page.keyboard.press("Escape");
      await expect(copy).toHaveCount(0);

      // From the group's own window; and from the menu of the file that defines it.
      await loop.getByRole("button", { name: "Open loop: Reviews repeat" }).click();
      await page.getByTestId("group-window-copy").click();
      await expect(copy).toBeVisible();
      await expect(page.getByTestId("group-window")).toHaveCount(0);
      expect(errors, String(size)).toEqual([]);
      await close();
    });
  }
  for (const phone of [false, true]) {
    test(`LP-11: the map repeats, splits and combines, at ${phone ? 390 : 1440}`, async ({ browser }) => {
      test.setTimeout(300_000);
      const { page, errors, close } = await read(browser, LOOP, phone);
      const lens = page.getByRole("group", { name: "How to look at the build" });
      await lens.getByText("Map", { exact: true }).click();
      const map = page.locator("[data-moment-map]");
      await map.waitFor({ timeout: 30_000 });
      for (const kind of ["beside", "loop", "started", "delegated"]) await expect(map.locator(`[data-map-group][data-group-kind="${kind}"]`), kind).toHaveCount(1);
      // What was set up is dashed and says so; what was recorded is solid and says so.
      const loop = map.locator('[data-group-kind="loop"]');
      await expect(loop).toContainText("Set up to continue when the review asks for changes");
      const drawn = (id: string | null) => map.locator(`g[data-map-group-line="${id}"]`);
      await expect(drawn(await loop.getAttribute("data-map-group")).first()).toHaveAttribute("data-line", "dashed");
      const beside = map.locator('[data-group-kind="beside"]');
      await expect(beside).toContainText("Recorded");
      // Into three boxes, and from two of them into the step in the third.
      await expect(drawn(await beside.getAttribute("data-map-group"))).toHaveCount(5);
      await beside.scrollIntoViewIfNeeded();
      await frame(page, `lp-11-beside${phone ? "-390" : ""}`);
      await loop.scrollIntoViewIfNeeded();
      await frame(page, `lp-11-loop${phone ? "-390" : ""}`);
      // The agents open by setup, then by task.
      const started = map.locator('[data-group-kind="started"]');
      await started.getByRole("button", { name: /^Show the setups/ }).click();
      await expect(started.locator("[data-map-group-row]")).toHaveCount(2);
      await started.getByRole("button", { name: "By task" }).click();
      await expect(started.locator("[data-map-group-row]")).toHaveCount(6);
      await started.scrollIntoViewIfNeeded();
      await frame(page, `lp-11-started${phone ? "-390" : ""}`);
      // The same window as the List's.
      await loop.getByRole("button", { name: "Open loop: Reviews repeat" }).click();
      await expect(page.getByTestId("group-window").getByRole("heading", { name: "Reviews repeat" })).toBeVisible();
      expect(errors).toEqual([]);
      await close();
    });
  }
  test("LP-12: at 390 a group is its summary, its members and where they came together; a member goes back to it (22, 23)", async ({ browser }) => {
    test.setTimeout(300_000);
    const { page, errors, close } = await read(browser, BESIDE, true);
    const beside = page.locator('[data-testid="link-group"][data-group-kind="beside"]').first();
    await beside.waitFor({ timeout: 60_000 });
    // One column: every member under the one before it, at the same left edge.
    const boxes = await beside.getByTestId("group-session").evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect()).map(({ left, top }) => [Math.round(left), Math.round(top)]));
    expect(new Set(boxes.map(([left]) => left)).size).toBe(1);
    expect(boxes.map(([, top]) => top)).toEqual([...boxes.map(([, top]) => top)].sort((a, b) => a - b));
    await beside.evaluate((box) => window.scrollBy(0, box.getBoundingClientRect().top - 70));
    await page.waitForTimeout(300);
    await frame(page, "22-mob-parallel");
    const loop = page.locator('[data-testid="link-group"][data-group-kind="loop"]').first();
    await page.goto(`/b2/${cli.build.slug}#node-${LOOP}`);
    await loop.waitFor({ timeout: 60_000 });
    await loop.evaluate((box) => window.scrollBy(0, box.getBoundingClientRect().top - 70));
    await page.waitForTimeout(300);
    await frame(page, "23-mob-loop");
    // The loop's window, scrolled to its turns; the second turn, and back to the same place.
    const place = await page.evaluate(() => window.scrollY);
    await loop.getByRole("button", { name: "Open loop: Reviews repeat" }).click();
    const dialog = page.getByTestId("group-window");
    const turn = dialog.getByRole("button", { name: /Count the lines in YAML from one/ });
    await turn.scrollIntoViewIfNeeded();
    const down = await dialog.evaluate((el) => el.scrollTop);
    await turn.click();
    const crumb = page.locator('[data-step-card-scroll] [data-testid="group-crumb"], [role="dialog"] [data-ui="window-header"] [data-testid="group-crumb"]').first();
    await expect(crumb).toHaveText("Reviews repeat›Turn 2");
    await page.waitForTimeout(500);
    await frame(page, "lp-12-turn-390");
    await crumb.getByRole("button", { name: "Back to Reviews repeat" }).click();
    await expect(dialog).toBeVisible();
    expect(Math.abs((await dialog.evaluate((el) => el.scrollTop)) - down)).toBeLessThan(3);
    await expect(turn).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - place)).toBeLessThan(3);
    expect(errors).toEqual([]);
    await close();
  });
  for (const phone of [false, true]) {
    test(`LP-12: 120 tasks are a list to look through, at ${phone ? 390 : 1440}`, async ({ browser }) => {
      test.setTimeout(300_000);
      const seed = seedFor("cli") as unknown as Record<string, Record<string, unknown>[]>;
      const many = withTasks({ making: cli.build.making as unknown, nodes: cli.nodes as never }, 120) as unknown as { making: unknown; nodes: Record<string, unknown>[] };
      const others = seed.build_nodes.filter((node) => node.build_id !== cli.build.id);
      const large = { ...seed, builds: seed.builds.map((build) => (build.id === cli.build.id ? { ...build, making: many.making } : build)), build_nodes: [...others, ...many.nodes] };
      const { page, errors, close } = await open(browser, large as never, `/b2/${cli.build.slug}#node-${FAN_OUT}`, phone);
      const show = page.getByRole("button", { name: "Show the 120 tasks" }).first();
      await show.waitFor({ timeout: 60_000 });
      await expect(page.getByText(TASK_TITLE(1))).toHaveCount(0);
      const began = Date.now();
      await show.click();
      const list = page.getByTestId("group-tasks-window");
      const rows = list.getByTestId("group-task-row");
      await rows.first().waitFor();
      expect(Date.now() - began, "the list opens").toBeLessThan(2_000);
      await expect(list.getByTestId("group-tasks-coverage")).toContainText("120 conversations included");
      expect(await rows.count()).toBeLessThan(40);
      await page.waitForTimeout(300);
      await frame(page, `lp-12-tasks-${phone ? 390 : 1440}`);
      // To the last one, still only the rows in view.
      await list.getByTestId("group-tasks-list").evaluate((el) => el.scrollTo(0, el.scrollHeight));
      await expect(list.locator('[aria-posinset="120"]')).toBeVisible();
      expect(await rows.count()).toBeLessThan(40);
      const down = await list.getByTestId("group-tasks-list").evaluate((el) => el.scrollTop);
      const last = rows.last().getByRole("button");
      await last.click();
      const crumb = page.locator('[data-step-card-scroll] [data-testid="group-crumb"], [role="dialog"] [data-ui="window-header"] [data-testid="group-crumb"]').first();
      await expect(crumb).toContainText("Step 3›");
      await page.waitForTimeout(300);
      await frame(page, `lp-12-member-${phone ? 390 : 1440}`);
      await crumb.getByRole("button", { name: "Back to Step 3" }).click();
      await expect(list).toBeVisible();
      await expect.poll(() => list.getByTestId("group-tasks-list").evaluate((el) => el.scrollTop)).toBe(down);
      await list.getByRole("searchbox", { name: "Find a task" }).fill("issue 341");
      await expect(rows).toHaveCount(1);
      // The step's own viewer names them once too, in the desktop panel (VW-01: the phone's block has no links).
      await page.keyboard.press("Escape");
      await page.locator(`[data-node-id="${FAN_OUT}"] h3`).first().click();
      const viewer = page.getByTestId("step-viewer");
      await viewer.waitFor();
      if (!phone) await expect(viewer.getByRole("button", { name: "Show the 120 tasks" }).first()).toBeVisible();
      await expect(viewer.getByText(TASK_TITLE(1))).toHaveCount(0);
      await page.waitForTimeout(500);
      await frame(page, `lp-12-viewer-${phone ? 390 : 1440}`);
      expect(errors).toEqual([]);
      await close();
    });
  }

  for (const phone of [false, true]) {
    test(`LP-13: the composer draws the four groups and opens each, at ${phone ? 390 : 1440}`, async ({ browser }) => {
      test.setTimeout(300_000);
      const { page, errors, close } = await compose(browser, "cli", phone);
      // Sessions the composer has folded are opened, so every group is on the page.
      for (const number of [1, 2, 4, 6]) {
        const folded = page.getByRole("button", { name: `Expand Session ${number}`, exact: true });
        if (await folded.isVisible().catch(() => false)) await folded.click();
      }
      // The draft is still filling in above them.
      await page.waitForTimeout(1500);
      for (const [name, kind] of [["Open group: 3 delegated tasks", "delegated"], ["Open group: 20 agents from 2 setups", "started"], ["Open group: 3 sessions ran beside each other", "beside"], ["Open loop: Reviews repeat", "loop"]]) {
        await page.getByRole("button", { name }).first().click();
        const dialog = page.getByTestId("group-window");
        await expect(dialog).toHaveAttribute("data-group-kind", kind);
        // The builder can change it, and take the group away without its pieces.
        await expect(dialog.getByTestId("group-window-remove")).toBeVisible();
        await page.waitForTimeout(300);
        await frame(page, `lp-13-composer-${kind}-${phone ? 390 : 1440}`);
        await page.keyboard.press("Escape");
        await expect(dialog).toHaveCount(0);
        await expect(page.getByRole("button", { name }).first()).toBeFocused();
      }
      expect(errors).toEqual([]);
      await close();
    });
  }

  /* The report's five reader tasks, on the plain build and on the one with groups. Each says where the answer stands and how many
     presses it takes; what that means is in `design/audits/lp/lp-13-before.md`. */
  test("LP-13: the five reader tasks, plain against groups", async ({ browser }) => {
    test.setTimeout(300_000);
    const column = async (page: Page) => (await page.getByTestId("build-steps").first().innerText()).replace(/\s+/g, " ");
    const spread = async (page: Page) => {
      const all = page.getByRole("button", { name: "Expand all" });
      if (await all.isVisible().catch(() => false)) await all.click();
      await page.waitForTimeout(800);
    };

    const before = await open(browser, seedFor("cli-plain"), `/b2/${plain.build.slug}`);
    await before.page.getByTestId("build-steps").waitFor({ timeout: 60_000 });
    await spread(before.page);
    const told = await column(before.page);
    // 1 to 5: nothing in the plain column answers them. The nearest it comes to the second is the line the Map's stages give.
    expect(told).not.toMatch(/repeat|ran beside|brought together|combines|not supplied|How many ran at once/i);
    expect(told).toContain("Same stage as Session 4");
    await expect(before.page.getByRole("button", { name: /^Copy the (loop|group|setups)/ })).toHaveCount(0);
    await frame(before.page, "lp-13-tasks-plain");
    expect(before.errors).toEqual([]);
    await before.close();

    const { page, errors, close } = await open(browser, seedFor("cli"), `/b2/${cli.build.slug}`);
    await page.getByTestId("build-steps").waitFor({ timeout: 60_000 });
    await spread(page);
    const group = (kind: string) => page.locator(`[data-testid="link-group"][data-group-kind="${kind}"]`).first();
    const started = page.getByTestId("started-group").first();
    const dialog = page.getByTestId("group-window");

    // 1. What makes the review repeat: on the tile; the file itself is one press away.
    await expect(group("loop")).toContainText("Set up in .claude/settings.json");
    await expect(group("loop")).toContainText("When the review asks for changes");
    await group("loop").getByRole("button", { name: /^Open loop: / }).click();
    await expect(dialog.getByTestId("group-window-code")).toContainText('"Stop"');
    await page.keyboard.press("Escape");
    // 2. Which sessions ran beside each other, and 3. where their work came together: on the tile.
    await expect(group("beside").getByTestId("group-session")).toHaveCount(3);
    await expect(group("beside")).toContainText("Sessions 4, 5 and 6 ran beside each other");
    await expect(group("beside").getByTestId("group-join")).toContainText("Step 14 · Merge the three branches");
    // 4. What another builder needs: Copy, which says what stays behind.
    await group("loop").getByRole("button", { name: /^Copy the loop: / }).click();
    const copy = page.getByTestId("group-copy");
    await expect(copy.getByTestId("group-copy-needs")).toContainText("Claude Code");
    await expect(copy.getByTestId("group-copy-left")).toContainText("recorded turns");
    await page.keyboard.press("Escape");
    // 5. What is missing from the fan-out: on the tile.
    await expect(started.getByTestId("group-coverage")).toContainText("14 conversations were not supplied");

    // The misreadings the report asks to watch for. A count is never said to be how many ran at once.
    await expect(started).toContainText("How many ran at once: Not recorded");
    await expect(started).not.toContainText(/20 (ran )?at once/);
    // Combining is not approval: the join is a manual step, and no group says approved, passed or checked.
    for (const kind of ["beside", "loop"]) await expect(group(kind)).not.toContainText(/approved|passed|checked|verified/i);
    // A definition is what somebody set up, never something this site did.
    await expect(group("loop")).toContainText("Set up in");
    await expect(group("loop")).not.toContainText(/OpenBuilds|Recorded/);
    await group("loop").scrollIntoViewIfNeeded();
    await frame(page, "lp-13-tasks-groups");
    expect(errors).toEqual([]);
    await close();
  });

  test("contact sheets: each frame beside its picture", async ({ browser }) => {
    test.setTimeout(120_000);
    const pictures = readdirSync(PICTURES).filter((name) => name.endsWith(".jpg")).sort();
    expect(pictures).toHaveLength(23);
    for (const picture of pictures) {
      const stem = picture.replace(/\.jpg$/, "");
      const taken = `${OUT}/${stem}.png`;
      await contactSheet(browser, { frame: existsSync(taken) ? taken : null, picture: `${PICTURES}/${picture}`, out: `${SHEETS}/${stem}.jpg`, label: stem });
    }
  });
});
