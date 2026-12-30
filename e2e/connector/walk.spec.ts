// MC-00 Part 3, completed by MC-15 Part 4: the connector walk. One frame for each picture in design/reference/connector/pictures/,
// named after it, taken on the real pages with the sample hub (`support/connectorWorld.ts`), in the dusk theme at 1440 by 900,
// scale 1.5, as the pictures were drawn, and read as contact sheets beside the reference.
//
//   01-sources-hub       /drafts                     beside 01-proposed-sources-hub.jpg
//   02-source-group      /drafts, a group open       beside 02-proposed-source-group.jpg
//   03-manage-tool       /drafts, Manage open        beside 03-proposed-manage-tool.jpg
//   03-disconnected      /drafts, after Disconnect   (no picture: the toast and the tool's row)
//   04-connect           /connect                    beside 04-proposed-connect.jpg
//   05-composed-draft    /compose/<iht>              beside 05-proposed-composed-draft.jpg: the composer's source panel
//   05-still-writing     /compose/<iht>, a tool still writing it (no picture: RE-06's section and its Take over)
//   06-build-line        /b2/<iht slug>              beside 06-proposed-build-line.jpg
//   07-raw-send          /drafts, a raw send arrived (no picture: the hub with the Claude Code send in it)
//   08-claude-code-review  /compose/start, its review  (no picture: edited files inside their steps, and the held line)
//
// The walk, in the prompt's order: connect with the four switches; a raw send from a session fixture (07, 08); a composed draft
// (05); the hub with groups, sources, reads (01, 02); Manage and Disconnect (03); the composer's source panel (05); the build
// page line (06); a raw Claude Code session whose edited files land inside their steps (08). Its commands and plans cannot
// land there until the TR series adds their kinds (TR-05 commands, TR-06 plans): until then the walk checks the review's
// line that says they are held back and kept with the source, which TR replaces with the pieces themselves.
//
// The Drafts frames are taken at the pictures' today. Frames go to test-results/connector/.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { CLAUDE_CODE_SEND, claudeCodeSend } from "./support/claudeCodeSend";
import { CONNECTOR_WORLD, installConnectorWorld, type WorldExtras } from "./support/connectorWorld";

const OUT = "test-results/connector";
const { draft } = CONNECTOR_WORLD;

async function open(browser: Browser, path: string, build: "draft" | "published" = "draft", at?: string, extras?: WorldExtras): Promise<{ page: Page; errors: string[] }> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, colorScheme: "dark", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  await installConnectorWorld(page, { build, extras });
  // MC-07: the hub's times ("2 h ago", "2 reads today") read from the pictures' today.
  if (at) await page.clock.setFixedTime(new Date(at));
  await page.goto(path, { waitUntil: "load" });
  return { page, errors };
}

const frame = (page: Page, name: string, fullPage = false) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage });

test.describe("the connector walk", () => {
  test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

  test("Drafts: the hub, a group, Manage", async ({ browser }) => {
    test.setTimeout(180_000);
    const { page, errors } = await open(browser, "/drafts", "draft", CONNECTOR_WORLD.now);
    await expect(page.getByTestId("drafts-view").first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(draft.title).first()).toBeVisible({ timeout: 30_000 });
    // MC-07: the hub, as 01-proposed-sources-hub.jpg draws it.
    await expect(page.getByRole("heading", { name: "3 builds found in your sources" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("heading", { name: "14 sources" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "4 connected tools" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "2 reads today" })).toBeVisible();
    await page.waitForTimeout(1000);
    await frame(page, "01-sources-hub", true);

    // 02-proposed-source-group.jpg: the iht group open.
    await page.getByRole("button", { name: "Ask your AI: Inheritance tax calculator" }).click();
    await expect(page.getByTestId("hub-group-panel")).toBeVisible();
    await expect(page.getByTestId("hub-group-source")).toHaveCount(5);
    await page.waitForTimeout(500);
    await frame(page, "02-source-group");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("hub-group-panel")).toHaveCount(0);

    // 03-proposed-manage-tool.jpg: Manage for Claude.
    await page.getByRole("button", { name: "Manage Claude", exact: true }).click();
    await expect(page.getByTestId("hub-manage-panel")).toBeVisible();
    await expect(page.getByRole("switch")).toHaveCount(4);
    await page.waitForTimeout(500);
    await frame(page, "03-manage-tool");

    // MC-15: Disconnect, asked once, and what it sent stays.
    await page.getByRole("button", { name: "Disconnect Claude", exact: true }).click();
    await page.getByRole("button", { name: "Disconnect", exact: true }).click();
    await expect(page.getByText("Claude is disconnected. What it sent stays in your Sources.").first()).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(500);
    await frame(page, "03-disconnected");
    expect(errors).toEqual([]);
    await page.context().close();
  });

  test("Drafts on a phone: the same sections, stacked", async ({ browser }) => {
    test.setTimeout(180_000);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "dark", reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
    await installConnectorWorld(page, { build: "draft" });
    await page.clock.setFixedTime(new Date(CONNECTOR_WORLD.now));
    await page.goto("/drafts", { waitUntil: "load" });
    await expect(page.getByRole("heading", { name: "3 builds found in your sources" })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole("heading", { name: "14 sources" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "4 connected tools" })).toBeVisible();
    await page.waitForTimeout(800);
    await frame(page, "01-sources-hub-phone", true);
    await page.getByRole("button", { name: "Ask your AI: Inheritance tax calculator" }).click();
    await expect(page.getByTestId("hub-group-panel")).toBeVisible();
    await frame(page, "02-source-group-phone");
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test("Connect", async ({ browser }) => {
    test.setTimeout(120_000);
    const { page, errors } = await open(browser, "/connect");
    await expect(page.getByTestId("connect-view")).toBeVisible({ timeout: 60_000 });
    // MC-09: the four switches under Add the connector, Ask your AI with three things to say, the plugin.
    await expect(page.getByRole("list", { name: "What it may do" }).getByRole("listitem")).toHaveCount(4);
    await expect(page.getByText("It can never post, publish or read anyone else's drafts.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ask your AI" })).toBeVisible();
    await expect(page.getByTestId("connect-phrases").getByRole("listitem")).toHaveCount(3);
    await expect(page.getByRole("heading", { name: "Coding tools: add the plugin" })).toBeVisible();
    await page.waitForTimeout(800);
    await frame(page, "04-connect", true);
    expect(errors).toEqual([]);
    await page.context().close();
  });

  test("the composer on the iht draft", async ({ browser }) => {
    test.setTimeout(180_000);
    const { page, errors } = await open(browser, `/compose/${draft.id}`);
    await expect(page.getByTestId("sandbox-build-head-row")).toBeVisible({ timeout: 60_000 });
    // MC-06's source panel, as 05-proposed-composed-draft.jpg draws it.
    await expect(page.getByText("Composed by Claude").first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("48 values").first()).toBeVisible();
    await expect(page.getByText("31 quoted").first()).toBeVisible();
    await expect(page.getByText("2 gaps").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Keep, marked rebuilt" }).first()).toBeVisible();
    await page.waitForTimeout(1500);
    await frame(page, "05-composed-draft");
    expect(errors).toEqual([]);
    await page.context().close();
  });

  test("the composer while a tool is still writing", async ({ browser }) => {
    test.setTimeout(180_000);
    const { page, errors } = await open(browser, `/compose/${draft.id}`, "draft", undefined, { composed: { writing_since: "2026-12-28T10:00:00Z", taken_over_at: null } });
    // RE-06: it says so, and one press takes the draft over.
    const writing = page.getByTestId("composed-writing");
    await expect(writing).toContainText("Claude is still writing this", { timeout: 60_000 });
    await expect(writing.getByRole("button", { name: "Take over" })).toBeEnabled();
    await writing.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await frame(page, "05-still-writing");
    expect(errors).toEqual([]);
    await page.context().close();
  });

  test("the build page", async ({ browser }) => {
    test.setTimeout(180_000);
    const { page, errors } = await open(browser, `/b2/${draft.slug}`, "published");
    await page.waitForSelector('[data-testid="build-title-block"]', { timeout: 60_000 });
    // MC-15 Part 1: one line under the builder.
    await expect(page.getByTestId("build-composed-line")).toHaveText(CONNECTOR_WORLD.composed.line, { timeout: 30_000 });
    await page.waitForTimeout(1500);
    await frame(page, "06-build-line");
    expect(errors).toEqual([]);
    await page.context().close();
  });
  test("a raw send of a Claude Code session: in Sources, then its steps with what each made inside", async ({ browser }) => {
    test.setTimeout(240_000);
    const send = claudeCodeSend();
    // The reader the server routes the plugin's bundle to, and what it carried.
    expect(send.reader).toBe("claude-code");
    expect(send.steps.map((step) => step.text)).toEqual(["Write the schema from the audit", "Add the migration from v1 files", "Commit it"]);
    // Edited files are pieces inside the step that made them, never steps.
    expect(send.steps.map((step) => step.files)).toEqual([["src/config/schema.ts"], ["src/config/schema.ts", "src/config/migrate.ts"], []]);
    // Commands and plans wait in the kept source until the registry has their kinds (TR); the reading counts them and
    // the review says so.
    expect(send.held).toEqual({ commands: 6, plans: 2 });
    expect(send.proposal.reading.known_losses).toContainEqual({ code: "piece_kind_not_live", count: 8 });
    expect(send.proposal.nodes.every((node) => node.type === "code")).toBe(true);
    const HELD_LINE = "8 commands and plans aren't shown yet. They're kept with the session's source.";
    expect(send.proposal.warnings).toContainEqual({ code: "piece_kind_not_live", message: HELD_LINE });

    const extras = { import_sessions: [send.row], import_sources: [send.source] };
    const { page, errors } = await open(browser, "/drafts", "draft", CONNECTOR_WORLD.now, extras);
    await expect(page.getByRole("heading", { name: "15 sources" })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(CLAUDE_CODE_SEND.title).first()).toBeVisible();
    await page.waitForTimeout(800);
    await frame(page, "07-raw-send", true);

    // The review: what the reader found, before anything is saved.
    await page.goto("/compose/start", { waitUntil: "load" });
    const waiting = page.getByRole("region", { name: "Waiting for your review" });
    await expect(waiting).toBeVisible({ timeout: 60_000 });
    // 13 of the sample's sources wait (one is in the iht draft already), and this send.
    await expect(waiting.getByTestId("waiting-import-review")).toHaveCount(14);
    await page.waitForTimeout(500);
    await frame(page, "08-waiting");
    await waiting.getByTestId("waiting-import-review").first().click();
    await expect(page.getByText("From Claude Code, 3 steps and 3 parts").first()).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("3 prompts in sequence").first()).toBeVisible({ timeout: 30_000 });
    const showAll = page.getByRole("button", { name: /Show all 3/ });
    if (await showAll.count()) await showAll.first().click();
    for (const step of send.steps) await expect(page.getByText(step.text, { exact: true }).first()).toBeVisible();
    // The edited files sit in the steps that edited them: schema.ts in turn 1, migrate.ts in turn 2.
    await expect(page.getByText("src/config/migrate.ts").first()).toBeVisible();
    // The commands and plans held back are said, headed by their count, so nothing goes missing unseen.
    await expect(page.getByText(HELD_LINE, { exact: true })).toBeVisible();
    await page.waitForTimeout(800);
    await frame(page, "08-claude-code-review", true);
    expect(errors).toEqual([]);
    await page.context().close();
  });
});
