// MC-00 Part 3: the connector walk. One frame for each picture in design/reference/connector/pictures/, named after it, taken on
// the real pages with the sample hub (`support/connectorWorld.ts`), in the dusk theme at 1440 by 900, scale 1.5, as the pictures were
// drawn. It passes today: each frame is today's page. Later MC prompts make the frames match the proposed pictures, and read them
// as contact sheets beside the reference.
//
//   01-sources-hub     /drafts                  beside 01-proposed-sources-hub.jpg (and 01-today-drafts.png)
//   02-source-group    /drafts, a group open    beside 02-proposed-source-group.jpg
//   03-manage-tool     /drafts, Manage open     beside 03-proposed-manage-tool.jpg
//   04-connect         /connect                 beside 04-proposed-connect.jpg (and 04-today-connect.png)
//   05-composed-draft  /compose/<iht>           beside 05-proposed-composed-draft.jpg (and 05-today-composer.png)
//   06-build-line      /b2/<iht slug>           beside 06-proposed-build-line.jpg (and 06-today-build.png)
//
// Frames 02 and 03 open the iht group and Manage for Claude (MC-07). The Drafts frames are taken at the pictures' today.
// Frames go to test-results/connector/.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { CONNECTOR_WORLD, installConnectorWorld } from "./support/connectorWorld";

const OUT = "test-results/connector";
const { draft } = CONNECTOR_WORLD;

async function open(browser: Browser, path: string, build: "draft" | "published" = "draft", at?: string): Promise<{ page: Page; errors: string[] }> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, colorScheme: "dark", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  await installConnectorWorld(page, { build });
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
    await page.waitForTimeout(1500);
    await frame(page, "05-composed-draft");
    expect(errors).toEqual([]);
    await page.context().close();
  });

  test("the build page", async ({ browser }) => {
    test.setTimeout(180_000);
    const { page, errors } = await open(browser, `/b2/${draft.slug}`, "published");
    await page.waitForSelector('[data-testid="build-title-block"]', { timeout: 60_000 });
    await page.waitForTimeout(1500);
    await frame(page, "06-build-line");
    expect(errors).toEqual([]);
    await page.context().close();
  });
});
