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
import { existsSync, mkdirSync, readdirSync } from "node:fs";

import { installFakeDb } from "../a11y/fakeDb";
import { MAP_VISUALISER_BUILDS, seedFor } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";
import { draftSeed } from "../map-visualiser/composer";
import { signIn } from "../pagestate/network";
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
    // Session 4's menu, Step 11's menu, Add step, and Step 11's input picker, as they are today.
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
      await frame(page, phone ? "lp-02-window-390" : "08-w-loop");
      // The group it defines: the first turn of the loop.
      await dialog.getByTestId("defined-group").click();
      await expect(page.getByText("Make every schema error name the file and the line").first()).toBeVisible();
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
      // In the step's viewer it opens its session's window, which says where the work came together and goes back there.
      await bring(page, JOIN, 160);
      const card = page.locator(`#step-${JOIN}, [data-node-id="${JOIN}"]`).first();
      await (phone ? card.getByText("Merge the three branches").first() : card.getByRole("button", { name: "Open manual step" }).last()).click();
      // A phone keeps the steps either side mounted.
      const links = page.locator("[data-step-links]").filter({ hasText: "feat/wire-commands" });
      await expect(links.locator("[data-step-piece]").filter({ hasText: /S[456]$/ })).toHaveCount(3);
      await frame(page, `lp-03-viewer-${phone ? 390 : 1440}`);
      await links.getByRole("button", { name: "test/v1-fixtures, Branch · Session 5" }).click();
      const together = page.getByRole("button", { name: "Came together in Step 14: Merge the three branches" });
      await expect(together).toBeVisible();
      await frame(page, `lp-03-session-${phone ? 390 : 1440}`);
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

  /* One step per later prompt: `test.fixme` until the prompt fills it. */
  test.fixme("LP-04: one reader and one writer for the build's links", async () => {});
  test.fixme("LP-05: the four groups and their windows (01, 02, 03, 04, 05, 07, 08)", async () => {});
  test.fixme("LP-06: every group made by hand, from the build with none (11 to 20)", async () => {});
  test.fixme("LP-07: an import proposes, the builder confirms (10)", async () => {});
  test.fixme("LP-08: the readers keep parentage, and take a repeated history out", async () => {});
  test.fixme("LP-09: a turn is pinned to the version it used (08)", async () => {});
  test.fixme("LP-10: Copy gives what runs (09)", async () => {});
  test.fixme("LP-11: the map's bracket and join", async () => {});
  test.fixme("LP-12: the phone, and large groups (22, 23)", async () => {});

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
