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
import { MAP_VISUALISER_BUILDS, seedFor } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";
import { COMMENTS, PRIYA } from "../build-page/build";
import { draftSeed } from "../map-visualiser/composer";
import { contactSheet, PICTURES } from "./sheet";

const OUT = "test-results/tile-rule";
const SHEETS = `${OUT}/sheets`;

const { cli, newsletter } = MAP_VISUALISER_BUILDS;
/** A step of a build by its title: the walk names steps as the pictures do, never by a number that the series changes. */
const idOf = (build: typeof cli, title: string): string => {
  const row = build.nodes.find((node) => node.title === title);
  if (!row) throw new Error(`no step "${title}" in ${build.build.slug}`);
  return row.id as string;
};
const STEP_4 = idOf(cli, "Write the schema from the audit");
const STEP_5 = idOf(cli, "Add the migration from v1 files");
const CHECK = idOf(cli, "Every v1 fixture loads");
const SEND = idOf(newsletter, "Send the approved issue with its cover");

/** The first check Claude ran after the migration, "5.4" on the page: the walk asserts that number. */
const COMMAND_5_4 = (cli.nodes.find((node) => (node.payload as { command?: string; made_by?: string }).made_by === STEP_5 && (node.payload as { command?: string }).command === "npx vitest run test/migrate.test.ts") as { id: string }).id;
/** Words only that command printed: nowhere on a tile. */
const PRINTED = "keeps comments in a v1 YAML file";

/** One reader's comment, stored on a node. */
const commentOn = (id: string) => ({ ...COMMENTS[0], id: "40000000-0000-4000-8000-0000000000a1", build_id: cli.build.id, node_id: id, body: "This is the line I would check first." });

const withPriya = (seed: Record<string, unknown[]>) => ({ ...seed, profiles: [...seed.profiles, PRIYA] });

/** The build as it is stored once a step has been added before Step 5: every later position moves on by one. */
function withStepBeforeFive() {
  const seed = seedFor("cli");
  const nodes = seed.build_nodes as Record<string, unknown>[];
  const five = nodes.find((node) => node.id === STEP_5) as Record<string, unknown>;
  const at = five.position as number;
  const added = { ...five, id: "added000-0000-4000-8000-000000000001", title: "Agree the names first", position: at, payload: { text: "Agree the names first.", session: (five.payload as { session?: string }).session } };
  return { ...seed, build_nodes: [...nodes.map((node) => (node.parent_id === null && (node.position as number) >= at ? { ...node, position: (node.position as number) + 1 } : node)), added] };
}

async function open(browser: Browser, seed: Record<string, unknown[]>, path: string, phone = false): Promise<{ page: Page; errors: string[]; close: () => Promise<void> }> {
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 3 : 1.5, colorScheme: "dark", reducedMotion: "reduce", isMobile: phone, hasTouch: phone });
  const page = await ctx.newPage();
  await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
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

    const page1 = await open(browser, seedFor("cli"), `/b2/${cli.build.slug}#node-${STEP_4}`);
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

    const page3 = await open(browser, draftSeed("cli"), `/compose/${cli.build.id}`);
    await page3.page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
    await bring(page3.page, STEP_5, 250);
    await frame(page3.page, "10-composer-added-step");
    expect(page3.errors).toEqual([]);
    await page3.close();

    const page4 = await open(browser, seedFor("cli"), `/b2/${cli.build.slug}#node-${STEP_5}`, true);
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
      const shown = await open(browser, seedFor("cli"), `/b2/${cli.build.slug}#node-${STEP_4}`, phone);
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
      const shown = await open(browser, seedFor("cli"), `/b2/${cli.build.slug}#node-${STEP_4}`, phone);
      await expect(shown.page.getByText("Write the schema from the audit").first()).toBeVisible({ timeout: 60_000 });
      await bring(shown.page, STEP_4, phone ? 70 : 150);
      await expect(shown.page.getByText(/9 sessions · 17 steps/).first()).toBeAttached();
      await expect(shown.page.getByText("3 steps · 7 outputs").first()).toBeVisible();
      // The schema is one tile, inside Step 4, numbered 4.2: no code card is a step.
      const schema = shown.page.getByTestId("output-tile").filter({ hasText: "src/config/schema.ts" });
      await expect(schema).toHaveCount(1);
      await expect(schema).toContainText("4.2");
      await expect(schema.getByTestId("output-eyebrow")).toHaveText(/^Code · TypeScript · \d+ lines$/);
      await expect(shown.page.locator('[data-testid="step-card"]').filter({ has: shown.page.getByRole("heading", { name: "src/config/schema.ts" }) }).filter({ hasNot: shown.page.getByTestId("output-tile") })).toHaveCount(0);
      expect(shown.errors).toEqual([]);
      await shown.close();
    }
  });
  test("TR-03: pieces inside a step are full pieces (02, 03)", async ({ browser }) => {
    test.setTimeout(300_000);
    const seed = { ...withPriya(seedFor("cli")), build_comments: [commentOn(COMMAND_5_4)] };
    for (const phone of [false, true]) {
      // Opened cold on 5.4: its session is open and the piece is there with its own comment count.
      const shown = await open(browser, seed, `/b2/${cli.build.slug}#node-${COMMAND_5_4}`, phone);
      const piece = shown.page.locator(`[data-testid="output-tile"][data-skel-id="${COMMAND_5_4}"]`).first();
      await expect(piece).toBeAttached({ timeout: 60_000 });
      if (!phone) {
        await expect(piece).toHaveAttribute("data-selected", "true");
        await expect(piece).toContainText("5.4");
        await expect(piece).toContainText(/1 (new )?comment/);
        await bring(shown.page, STEP_5, 90);
      }
      await frame(shown.page, phone ? "tr-03-address-390" : "tr-03-address");
      expect(shown.errors).toEqual([]);
      await shown.close();
    }
    // A word only a command printed is found in the composer.
    const composer = await open(browser, draftSeed("cli"), `/compose/${cli.build.id}`);
    await composer.page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 60_000 });
    await composer.page.getByRole("button", { name: "Find in build" }).click();
    await composer.page.getByTestId("find-field").locator("input").fill(PRINTED);
    await expect(composer.page.getByText(/^1 of \d+$/).first()).toBeVisible({ timeout: 15_000 });
    await frame(composer.page, "tr-03-find");
    expect(composer.errors).toEqual([]);
    await composer.close();
  });
  test("TR-04: links by id and version (09-panel-workflow, 11-composer-moved-piece)", async ({ browser }) => {
    test.setTimeout(300_000);
    const shown = await open(browser, seedFor("cli"), `/b2/${cli.build.slug}#node-${STEP_4}`);
    await expect(shown.page.getByText("Write the schema from the audit").first()).toBeVisible({ timeout: 60_000 });
    await bring(shown.page, STEP_4, 150);
    const inputs = shown.page.locator(`[data-testid="step-inputs"][data-edge-step="${STEP_4}"]`);
    await expect(inputs).toHaveText("2 inputsconfig-by-command.md2.1config-issues.md3.1");
    await expect(shown.page.getByTestId("output-tile").filter({ hasText: "src/config/schema.ts" })).toContainText(/Used in \d/);
    const rows = shown.page.getByTestId("bring-row");
    await expect(rows.first()).toHaveAttribute("aria-label", "Paste config-audit.md, 1.1. Before Step 2");
    await frame(shown.page, "tr-04-inputs");
    // A row is a link to its piece: the reader lands on it.
    await rows.nth(1).click();
    await expect(shown.page).toHaveURL(new RegExp("#node-"));
    // A step picked on the Map draws its pieces' lines.
    await shown.page.getByRole("button", { name: "Map", exact: true }).first().click();
    const map = shown.page.getByRole("region", { name: "Map of the build" });
    await map.waitFor({ timeout: 30_000 });
    await map.locator(`[data-tile-wrap="${STEP_4}"]`).first().getByText("Write the schema from the audit").first().click();
    await expect(map.locator(`[data-piece-line][data-to="${STEP_4}"]`)).toHaveCount(2);
    await frame(shown.page, "tr-04-map");
    expect(shown.errors).toEqual([]);
    await shown.close();

    const letter = await open(browser, seedFor("newsletter"), `/b2/${newsletter.build.slug}#node-${SEND}`);
    await letter.page.getByTestId("build-before-you-send").first().waitFor({ timeout: 60_000 });
    await letter.page.getByTestId("build-before-you-send").first().scrollIntoViewIfNeeded();
    await frame(letter.page, "09-panel-workflow");
    await letter.close();

    // The build with a step added before Step 5: the inputs, and the comment that was on 5.4, moved on by one.
    const later = await open(browser, { ...withPriya(withStepBeforeFive()), build_comments: [commentOn(COMMAND_5_4)] }, `/b2/${cli.build.slug}#node-${COMMAND_5_4}`);
    const moved = later.page.locator(`[data-testid="output-tile"][data-skel-id="${COMMAND_5_4}"]`).first();
    await expect(moved).toContainText("6.4", { timeout: 60_000 });
    await expect(moved).toContainText(/1 (new )?comment/);
    await expect(later.page.locator(`[data-testid="step-inputs"][data-edge-step="${STEP_5}"]`)).toContainText("4.2");
    expect(later.errors).toEqual([]);
    await later.close();
  });
  test.fixme("TR-05: Command (03-commands-in-a-step, 05-window-command)", async () => {});
  test.fixme("TR-06: Text and Plan (02-step-with-pieces, 06-window-plan)", async () => {});
  test.fixme("TR-07: Workflow (07-window-workflow, 08-workflow-in-a-step, 09-panel-workflow)", async () => {});
  test.fixme("TR-08: a Check and its commands (04-window-check, 14-phone-check)", async () => {});
  test.fixme("TR-09: what is missing and where it came from", async () => {});
  test.fixme("TR-10: the composer (10-composer-added-step, 11-composer-moved-piece, 12-composer-add)", async () => {});
  test.fixme("TR-11: phone and every width (13-phone-step, 14-phone-check)", async () => {});
  test.fixme("TR-12: words, cleanup, the full walk", async () => {});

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
