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
// Frames 02 and 03 open the group and Manage once the hub (MC-07) has them; until then they are the hub as it stands.
// Frames go to test-results/connector/.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { CONNECTOR_WORLD, installConnectorWorld } from "./support/connectorWorld";

const OUT = "test-results/connector";
const { draft } = CONNECTOR_WORLD;

async function open(browser: Browser, path: string, build: "draft" | "published" = "draft"): Promise<{ page: Page; errors: string[] }> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, colorScheme: "dark", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  await installConnectorWorld(page, { build });
  await page.goto(path, { waitUntil: "load" });
  return { page, errors };
}

const frame = (page: Page, name: string, fullPage = false) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage });

/** Clicks the first control with this name when the page has one, and says whether it did. */
async function openIfThere(page: Page, name: string): Promise<boolean> {
  const control = page.getByRole("button", { name, exact: true }).first();
  if ((await control.count()) === 0) return false;
  await control.click();
  await page.waitForTimeout(500);
  return true;
}

test.describe("the connector walk", () => {
  test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

  test("Drafts: the hub, a group, Manage", async ({ browser }) => {
    test.setTimeout(180_000);
    const { page, errors } = await open(browser, "/drafts");
    await expect(page.getByTestId("drafts-view").first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(draft.title).first()).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(1000);
    await frame(page, "01-sources-hub", true);

    await openIfThere(page, "Ask your AI");
    await frame(page, "02-source-group");
    await page.keyboard.press("Escape");

    await openIfThere(page, "Manage");
    await frame(page, "03-manage-tool");
    expect(errors).toEqual([]);
    await page.context().close();
  });

  test("Connect", async ({ browser }) => {
    test.setTimeout(120_000);
    const { page, errors } = await open(browser, "/connect");
    await expect(page.getByTestId("connect-view")).toBeVisible({ timeout: 60_000 });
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
