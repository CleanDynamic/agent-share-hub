// The frames for design/reference/agents, copied from design/reference/agents/source/frames.spec.ts.txt (AG-00 Part 3).
// Skipped unless AG_FRAMES=1, so CI never runs it. It needs the dev server.
//
// The overlay is read from, and the pictures written to, the reference folder. Each later AG prompt adds its own walk under
// e2e/agents/ that takes its real pictures.
import { test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { draftSeed } from "../map-visualiser/composer";
import { MAP_VISUALISER_BUILDS } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";

test.skip(process.env.AG_FRAMES !== "1", "Set AG_FRAMES=1 to take the agents frames.");

/** The overlay script `ag.js.txt` installs on the page, read loosely: it is reference tooling, not product code. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AgWindow = Window & { AG: any };

const REFERENCE = join(process.cwd(), "design/reference/agents");
const OUT = join(REFERENCE, "pictures");
const JS = () => readFileSync(join(REFERENCE, "source/ag.js.txt"), "utf8");
const shot = (page: Page, n: string) => page.screenshot({ path: `${OUT}/${n}.png` });
test("frames", async ({ browser }) => {
  test.setTimeout(400_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
  await installFakeDb(page, draftSeed("iht")); await servePictures(page); await signIn(page);
  await page.goto(`/compose/${MAP_VISUALISER_BUILDS.iht.build.id}`, { waitUntil: "load" });
  await page.getByTestId("sandbox-build-head-row").waitFor({ timeout: 90_000 }); await page.waitForTimeout(2500);
  await page.addScriptTag({ content: JS() });
  const ag = page.getByTestId("step-card").filter({ hasText: "Estate letter drafter" }).first();
  for (const h of await page.getByTestId("session-head").all()) { if (!(await ag.count())) { await h.locator("button").first().click().catch(() => {}); await page.waitForTimeout(400); } }
  await ag.scrollIntoViewIfNeeded(); const bb = await ag.boundingBox(); await page.evaluate((y) => window.scrollBy(0, y - 330), bb!.y); await page.waitForTimeout(500);
  await ag.click({ position: { x: 300, y: 12 } }); await page.waitForTimeout(1500);
  await page.mouse.move(5, 5); await shot(page, "t5");
  await page.evaluate(() => { const c = [...document.querySelectorAll('[data-testid="step-card"]')].find((x) => (x.textContent || "").includes("Estate letter drafter"))!; (window as unknown as AgWindow).AG.tile(c, document.querySelector('[data-testid="sandbox-details-slot"]')); });
  await page.waitForTimeout(800); await shot(page, "p5");
  await page.evaluate(() => { const c = [...document.querySelectorAll('[data-testid="step-card"]')].find((x) => (x.textContent || "").includes("Estate letter drafter"))!; (window as unknown as AgWindow).AG.calls(c); });
  await page.waitForTimeout(600); await shot(page, "p5b");
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(400);
  await page.getByTestId("title-add").click(); await page.waitForTimeout(700);
  // TR-10: under More types, which stays open once opened.
  if ((await page.getByTestId("add-more-types").getAttribute("aria-expanded")) === "false") await page.getByTestId("add-more-types").click();
  await page.getByRole("menuitem", { name: /^Agent/ }).first().click(); await page.waitForTimeout(1000);
  // AG-02: what is being recorded comes before the name.
  await page.getByRole("radio", { name: /^An agent I made/ }).check({ force: true }); await page.getByTestId("progression-next").click(); await page.waitForTimeout(400);
  await page.getByLabel("Name", { exact: true }).first().fill("Estate letter drafter");
  await page.getByRole("button", { name: "Next", exact: true }).click(); await page.waitForTimeout(800);
  for (const n of ["record", "pasted", "review", "approvals", "team"]) {
    await page.evaluate((f) => (window as unknown as AgWindow).AG[f](), n); await page.waitForTimeout(700); await shot(page, `p-${n}`);
    await page.evaluate(() => (window as unknown as AgWindow).AG.unclone());
  }
});
