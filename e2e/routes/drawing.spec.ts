// RT-08: the example route drawn: Step 6's tile, its session's head and the details panel in the composer (picture 06), the build page
// (09) and the phone (10), read beside design/reference/routes/pictures.
import { expect, test, type Page } from "@playwright/test";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS, seedFor } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";
import { STEP_SIX, showStepSix, withExampleRoute } from "./example";

const OUT = "design/audits/rt/pictures";
const LINE = "Route: Claude Code › GitHub (MCP) › Opus 5.5 + Haiku 5.5 · 2 subagents";
const { iht } = MAP_VISUALISER_BUILDS;

async function dusk(page: Page, seed: ReturnType<typeof seedFor>) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
  await installFakeDb(page, withExampleRoute(seed));
  await servePictures(page);
  await signIn(page);
  return errors;
}

/** Nothing in the line is cut, and no "›" is left at the end of a row without its link. */
async function lineFits(page: Page) {
  const line = page.getByLabel(LINE);
  await expect(line).toBeVisible();
  const cut = await line.getByTestId("route-stop").evaluateAll((stops) => stops.filter((stop) => stop.scrollWidth > stop.clientWidth + 1 || stop.getBoundingClientRect().height > 22).length);
  expect(cut).toBe(0);
  return line;
}

test("the composer draws the route on the tile, the session's head and the panel", async ({ browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  const errors = await dusk(page, draftSeed("iht"));
  await page.goto(`/compose/${iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 });
  const card = await showStepSix(page);
  await card.click({ position: { x: 300, y: 12 } });
  await lineFits(page);

  const head = page.getByTestId("session-head").nth(2);
  await expect(head.getByRole("listitem", { name: "GitHub (MCP)" })).toBeVisible();
  // Step 7 names Sonnet 5.5 for itself, so the session's line does too.
  await expect(page.getByText(/Opus 5\.5 \(claude-opus-5-5\), Sonnet 5\.5 and Haiku 5\.5 for 2 subagents/).first()).toBeVisible();

  const panel = page.getByTestId("sandbox-details-slot");
  const rows = panel.getByTestId("details-row");
  await expect(rows.nth(0)).toHaveText("HarnessClaude Code");
  await expect(rows.nth(1)).toHaveText("ThroughGitHubMCPRemote");
  await expect(rows.nth(2)).toHaveText("ModelOpus 5.5");
  await expect(rows.nth(3)).toHaveText("SubagentsHaiku 5.5 × 2");
  await expect(panel).toContainText("Opus 5.5 and Haiku 5.5");

  await expect(card.getByTestId("subagent-eyebrow").first()).toHaveText("Subagent · Haiku 5.5");
  await expect(card.getByText("Its own conversation: 9 messages. Returned five constants.")).toBeVisible();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.mouse.move(5, 5);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/06-step.png` });
  expect(errors).toEqual([]);
  await ctx.close();
});

for (const [name, width, height, phone] of [["09-build-page", 1440, 900, false], ["10-phone", 390, 844, true]] as const) {
  test(`the build page draws the route: ${name}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: "dark", isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 });
    const page = await ctx.newPage();
    const errors = await dusk(page, seedFor("iht"));
    await page.goto(`/b2/${(iht.build as unknown as { slug: string }).slug}`, { waitUntil: "load" });
    await page.waitForSelector('[data-testid="build-phone-head"], [data-testid="build-title-block"]', { timeout: 90_000 });
    const session = page.getByRole("button", { name: "Expand Session 3" });
    await session.scrollIntoViewIfNeeded();
    await session.click();
    await page.getByText(STEP_SIX).first().waitFor({ timeout: 15_000 });
    await lineFits(page);
    await expect(page.getByTestId("subagent-eyebrow").first()).toHaveText("Subagent · Haiku 5.5");
    await expect(page.getByRole("listitem", { name: "GitHub (MCP)" }).first()).toBeVisible();
    await page.waitForTimeout(1200);
    const top = page.getByText("Session 3 ·", { exact: false }).first();
    await top.evaluate((element, gap) => window.scrollBy(0, element.getBoundingClientRect().top - gap), phone ? 100 : 70);
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `${OUT}/${name}.png` });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
