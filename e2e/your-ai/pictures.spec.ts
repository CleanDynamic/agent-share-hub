// RE-18 Part 0: each picture in design/reference/your-ai/pictures/ that has a page, on the page as built, at the same size. Taken only
// when asked, into test-results/re-18/, to be laid beside the reference in design/audits/re/re-18/:
//
//   PICTURES=1 npx playwright test e2e/your-ai/pictures.spec.ts --project=desktop --trace off
import { expect, test, type Browser, type Page } from "@playwright/test";

import { posted } from "../build-page/build";
import { CONNECTOR_GRANTS, CONNECTOR_NOW, IHT } from "../connector/support/connectorWorld";
import { installBreakdownWorld } from "../connector/support/breakdownWorld";
import { TOMS, sgComments, sgNodes } from "../viewers/fixture-suggestions";
import { rebuild, rebuildNodes, viewerMedia, viewerNodes } from "../viewers/fixture-viewers";
import { VIEWER, openPage, pressSuggestion, type Size } from "../viewers/shared";
import { VARIABLE, account, open, seed } from "./support";

test.skip(!process.env.PICTURES, "Pictures are taken when asked");
test.setTimeout(100_000);

/** The references are 1280 wide pages in a 16:9-ish frame. */
const FRAME: Size = { name: "desktop", width: 1280, height: 660, phone: false };
const keep = async (page: Page, name: string) => {
  await page.waitForTimeout(600);
  await page.screenshot({ path: `test-results/re-18/${name}.png` });
};
async function hub(browser: Browser, path: string, world: Parameters<typeof installBreakdownWorld>[1], act: (page: Page) => Promise<void>, name: string) {
  const ctx = await browser.newContext({ viewport: FRAME, deviceScaleFactor: 2, reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
  await installBreakdownWorld(page, world);
  await page.clock.setFixedTime(new Date(CONNECTOR_NOW));
  await page.goto(path, { waitUntil: "load" });
  await act(page);
  await keep(page, name);
  await ctx.close();
}

test("01 start on Drafts", ({ browser }) => hub(browser, "/drafts", undefined, async (page) => {
  await page.getByRole("button", { name: "Make a build from something finished" }).first().click({ timeout: 60_000 });
  const panel = page.getByTestId("start-from-finished");
  await panel.getByLabel("What did you make?").fill("the inheritance tax calculator");
  await panel.getByRole("button", { name: "On this computer" }).click();
  await panel.getByRole("button", { name: "Copy" }).first().click();
}, "01"));

test("03 the breakdown on Drafts", ({ browser }) => hub(browser, "/drafts?breakdown=0b000000-0000-4000-8000-0000000000b1", undefined, async (page) => {
  await expect(page.getByTestId("breakdown-question").first()).toBeVisible({ timeout: 60_000 });
}, "03"));

test("05 the composer, written from the output", ({ browser }) => hub(browser, `/compose/${IHT.id}`, { written: { build: "draft", quoted: 3 } }, async (page) => {
  await expect(page.getByTestId("composed-values")).toContainText("written from the output", { timeout: 60_000 });
}, "05"));

test("06 Make this with my AI", async ({ browser }) => {
  const { page, close } = await open(browser, { signedIn: true, scale: 2, rpcs: { list_makings: { items: [], hidden: 0 } } });
  // Read when the page asks: her connected tools, as the auth server lists them.
  await page.route(/\/auth\/v1\/user\/oauth\/grants/, (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(CONNECTOR_GRANTS.slice(0, 1)) }));
  await page.setViewportSize(FRAME);
  await page.reload({ waitUntil: "load" });
  await page.getByRole("button", { name: "Make this with my AI" }).click();
  await expect(page.getByRole("menuitem", { name: /Follow on this page/ })).toBeVisible();
  await keep(page, "06");
  await close();
});

test("09 builds you're making", async ({ browser }) => {
  const rows = seed();
  const { rows: makings, rpcs } = account(rows);
  (rpcs.start_making as (args: Record<string, unknown>) => unknown)({ _what: "build" });
  const steps = makings[0].steps as Record<string, unknown>[];
  steps.slice(0, 7).forEach((step) => Object.assign(step, { done: true, reached: true, ...(step.type === "eval_run" && { outcome: "as_expected" }) }));
  Object.assign(steps[1], { changes: [{ kind: "changed", what: "Edinburgh desk" }, { kind: "changed", what: "Teal and slate" }] });
  Object.assign(steps[4], { changes: [{ kind: "changed", what: "Letter as Excel and PDF" }] });
  Object.assign(makings[0], { on_step: 8, place: "harness", tool: "Claude Code", changed: 3 });
  const other = (id: string, over: Record<string, unknown>) => ({ ...makings[0], id: `70000000-0000-4000-8000-0000000000${id}`, steps: [], changed: 0, ...over });
  const yesterday = new Date(Date.now() - 26 * 3_600_000).toISOString();
  makings.push(
    other("91", { title: "Podcast to weekly newsletter", builder: "tom", place: "chat", tool: "Claude", on_step: 3, step_count: 9, worked_at: yesterday }),
    other("92", { title: "Renewal risk alerts", builder: "ana", place: "page", tool: null, on_step: 9, step_count: 9, state: "finished", worked_at: yesterday }),
  );
  const { page, close } = await open(browser, { rows, rpcs, signedIn: true, scale: 2, path: "/library", wait: "making-row" });
  await page.setViewportSize(FRAME);
  await expect(page.getByTestId("making-row")).toHaveCount(3);
  await keep(page, "09");
  await close();
});

test("10 following on a phone", async ({ browser }) => {
  const { page, close } = await open(browser, { phone: true, scale: 2 });
  await keep(page, "10a");
  const bar = page.getByTestId("making-bar");
  await page.getByTestId("make-this").getByRole("button").click();
  await page.getByRole("menuitem", { name: /Follow on this page/ }).click();
  await page.getByRole("textbox", { name: VARIABLE }).fill("C-0147");
  await bar.getByRole("button", { name: "Start" }).click();
  for (let step = 1; step < 4; step += 1) {
    const was = await bar.getByRole("heading").textContent();
    await bar.getByRole("button", { name: /^(Done, next|Skip)$/ }).click();
    await expect(bar.getByRole("heading")).not.toHaveText(was!);
  }
  await keep(page, "10b");
  for (let hops = 0; hops < 12 && (await bar.getAttribute("data-view")) !== "check"; hops += 1) {
    const was = await bar.getByRole("heading").textContent();
    await bar.getByRole("button", { name: "Done, next" }).click();
    await expect(bar.getByRole("heading")).not.toHaveText(was!);
  }
  await keep(page, "10c");
  await close();
});

test("11 a version beside the original", async ({ browser }) => {
  const page = await openPage(browser, FRAME, { builds: [{ ...posted, rebuild_count: 1 }, { ...rebuild, root_build_id: posted.id }], build_nodes: [...viewerNodes, ...rebuildNodes], build_media: viewerMedia });
  // The viewer in the picture is VW-06's, not built yet: today a version is compared on a page of its own.
  await page.goto(`/b2/${rebuild.slug}/compare/${posted.slug}`, { waitUntil: "load" });
  await expect(page.getByText("Edinburgh desk", { exact: false }).last()).toBeVisible({ timeout: 45_000 });
  await expect(page.getByText("These two are not builds of the same thing.")).toHaveCount(0);
  await page.waitForTimeout(1500);
  await keep(page, "11");
  await page.context().close();
});

test("12 a suggestion", async ({ browser }) => {
  const page = await openPage(browser, FRAME, { build_nodes: sgNodes, build_comments: sgComments });
  await pressSuggestion(page, TOMS);
  await expect(page.locator(VIEWER.root("suggestion"))).toBeVisible();
  await keep(page, "12");
  await page.context().close();
});
